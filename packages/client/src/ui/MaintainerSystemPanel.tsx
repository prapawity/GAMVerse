import { useCallback, useEffect, useRef, useState } from "react";
import "./MaintainerSystemPanel.css";
import { HelpContactForm } from "./HelpContactForm";
import { PlatformSwitches } from "./PlatformSwitches";
import type { VoiceProblemCounts } from "@gammyverse/shared";
import { voiceProblemText, voiceServerText } from "./voiceHealthText";
import { plainText, requestJson } from "./entry/plainRequest";

const REFRESH_INTERVAL_MS = 30_000;

type ServiceStatus = { status?: string | null };
type Overview = {
  services?: {
    api?: ServiceStatus | null;
    database?: ServiceStatus | null;
    realtime?: (ServiceStatus & { activeRooms?: number | null; activeParticipants?: number | null }) | null;
    voice?: (ServiceStatus & { silentSinceMs?: number | null }) | null;
  } | null;
  counts?: {
    accounts?: number | null;
    suspendedAccounts?: number | null;
    offices?: number | null;
    activeOffices?: number | null;
    officeActivity24h?: number | null;
  } | null;
  voiceProblems?: VoiceProblemCounts | null;
  recentErrors?: { count?: number | null; windowMinutes?: number | null; complete?: boolean | null } | null;
};
const NOT_LOADED_LABEL = "Could not read how the servers are. Try again.";
const NOT_KNOWN_LABEL = "This says nothing about the offices: people inside may be working as usual.";
const OLDER_LABEL = "The numbers below are from before.";

function availableCount(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value.toLocaleString() : "Not known";
}

function statusTone(status: string | null | undefined) {
  const value = status?.toLowerCase();
  if (!value) return "unknown";
  if (["ok", "healthy", "up", "ready", "connected"].includes(value)) return "healthy";
  if (["degraded", "starting", "reconnecting", "warning"].includes(value)) return "warning";
  if (["down", "unhealthy", "failed", "error", "unavailable"].includes(value)) return "error";
  return "unknown";
}

function statusLabel(status: string | null | undefined) {
  return status?.trim() || "Not known";
}

function formatTimestamp(value: Date | null) {
  if (!value) return "Not updated yet";
  return value.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

const fetchOverview = (endpoint: string, signal: AbortSignal) => requestJson<Overview>(`${endpoint}/api/maintainer/overview`, { failure: NOT_LOADED_LABEL, signal });

export function MaintainerSystemPanel({ endpoint, view = "overview", onOfficeCreationChange }: { endpoint: string; view?: "overview" | "platform"; onOfficeCreationChange?: (enabled: boolean) => void }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(false);

  const refresh = useCallback(async (signal?: AbortSignal, initial = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (initial) setLoading(true);
    else setRefreshing(true);
    setError(null);
    const controller = signal ? null : new AbortController();
    try {
      const result = await fetchOverview(endpoint, signal ?? controller!.signal);
      if (signal?.aborted || !mountedRef.current) return;
      setOverview(result);
      setLastUpdated(new Date());
    } catch (cause) {
      if (signal?.aborted || !mountedRef.current) return;
      setError(plainText(cause, NOT_LOADED_LABEL));
    } finally {
      if (!signal?.aborted && mountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
      inFlightRef.current = false;
    }
  }, [endpoint]);

  useEffect(() => {
    if (view !== "overview") return;
    mountedRef.current = true;
    const controller = new AbortController();
    void refresh(controller.signal, true);
    const timer = window.setInterval(() => void refresh(), REFRESH_INTERVAL_MS);
    return () => {
      mountedRef.current = false;
      inFlightRef.current = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [refresh, view]);

  const services = overview?.services;
  const counts = overview?.counts;
  const serviceCards = [
    { key: "api", title: "API", status: services?.api?.status },
    { key: "database", title: "Database", status: services?.database?.status },
    { key: "realtime", title: "Realtime", status: services?.realtime?.status, rooms: services?.realtime?.activeRooms, participants: services?.realtime?.activeParticipants },
    { key: "voice", title: "Voice server", status: services?.voice?.status },
  ];
  const failures = voiceProblemText(overview?.voiceProblems), voiceProblem = voiceServerText(services?.voice?.status, services?.voice?.silentSinceMs);
  const countCards = [
    { label: "Accounts", value: counts?.accounts },
    { label: "Paused accounts", value: counts?.suspendedAccounts },
    { label: "Offices", value: counts?.offices },
    { label: "Active offices", value: counts?.activeOffices },
    { label: "Office activity · 24h", value: counts?.officeActivity24h },
  ];
  return <section className="lobby-panel maintainer-system-panel" aria-labelledby="maintainer-system-title">
    {view === "overview" ? <>
      <div className="card-heading">
        <div><span className="eyebrow">OPERATIONS</span><h2 id="maintainer-system-title">Service health</h2></div>
        <div className="maintainer-system-refresh-meta">
          <span>{refreshing ? "Refreshing…" : `Updated ${formatTimestamp(lastUpdated)}`}</span>
          <button type="button" className="lobby-button quiet" disabled={loading || refreshing} onClick={() => void refresh(undefined, !overview)}>{refreshing ? "Refreshing…" : "Refresh"}</button>
        </div>
      </div>
      {error && <div className="maintainer-system-error" role="alert"><span>{error} {overview ? OLDER_LABEL : NOT_KNOWN_LABEL}</span><button type="button" className="lobby-button quiet" disabled={refreshing} onClick={() => void refresh(undefined, !overview)}>Retry</button></div>}
      {loading && !overview ? <p className="empty-people" role="status">Loading system status…</p> : overview && <>
        <div className="maintainer-system-services" aria-label="Service health">
          {serviceCards.map((service) => <article className="maintainer-system-card" key={service.key} aria-label={`${service.title} service status`}>
            <span className="eyebrow">{service.title}</span>
            <span className={`maintainer-system-status is-${statusTone(service.status)}`} role="status"><i aria-hidden="true" />{statusLabel(service.status)}</span>
            {service.key === "realtime" && <div className="maintainer-system-service-details"><span><strong>{availableCount(service.rooms)}</strong> active rooms</span><span><strong>{availableCount(service.participants)}</strong> participants</span></div>}
            {service.key === "voice" && voiceProblem && <div className="maintainer-system-service-details"><span>{voiceProblem}</span></div>}
          </article>)}
        </div>
        <div className="maintainer-system-counts" aria-label="Platform counts">
          {countCards.map((item) => <article className="maintainer-system-count" key={item.label}><span>{item.label}</span><strong>{availableCount(item.value)}</strong></article>)}
          <article className="maintainer-system-count"><span>{failures.label}</span><strong>{failures.value}</strong></article>
          <article className="maintainer-system-count"><span>Server errors · {availableCount(overview?.recentErrors?.windowMinutes)} min</span><strong>{overview?.recentErrors?.complete === false ? `Partial · ${availableCount(overview?.recentErrors?.count)}` : availableCount(overview?.recentErrors?.count)}</strong></article>
        </div>
      </>}
    </> : <>
      <div className="card-heading"><div><span className="eyebrow">PLATFORM CONTROLS</span><h2 id="maintainer-system-title">Switches for all offices</h2><p>Every change counts for everybody at once.</p></div></div>
      <PlatformSwitches endpoint={endpoint} onOfficeCreationChange={onOfficeCreationChange} />
      <HelpContactForm endpoint={endpoint} />
    </>}
  </section>;
}
