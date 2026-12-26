import { useCallback, useEffect, useRef, useState } from "react";
import type { VoiceProblemCounts } from "@gammyverse/shared";
import { HelpContactForm } from "./HelpContactForm";
import { PlatformSwitches } from "./PlatformSwitches";
import { Button, Icon } from "./kit";
import { plainText, requestJson } from "./entry/plainRequest";
import {
  countWord,
  serviceTone,
  serviceWord,
  voiceServerText,
  voiceProblemText,
} from "./maintainer/maintainerView";
import { useWords } from "./words/useWords";
import { sayNow } from "./words/sayNow";
import { useDayWriter } from "./words/useDayWriter";
import { useShownSettings } from "../settings/browserSettings";
import { serverText } from "./words/serverText";
const REFRESH_INTERVAL_MS = 30_000;
type Service = {
  status?: string | null;
  activeRooms?: number | null;
  activeParticipants?: number | null;
  silentSinceMs?: number | null;
};
type Overview = {
  services?: {
    api?: Service | null;
    database?: Service | null;
    realtime?: Service | null;
    voice?: Service | null;
  } | null;
  counts?: {
    accounts?: number | null;
    suspendedAccounts?: number | null;
    offices?: number | null;
    activeOffices?: number | null;
    officeActivity24h?: number | null;
  } | null;
  voiceProblems?: VoiceProblemCounts | null;
  recentErrors?: {
    count?: number | null;
    windowMinutes?: number | null;
    complete?: boolean | null;
  } | null;
};
export function MaintainerSystemPanel({
  endpoint,
  view = "overview",
  onOfficeCreationChange,
}: {
  endpoint: string;
  view?: "overview" | "platform";
  onOfficeCreationChange?(enabled: boolean): void;
}) {
  const say = useWords(),
    write = useDayWriter(),
    { language } = useShownSettings();
  const [overview, setOverview] = useState<Overview | null>(null),
    [loading, setLoading] = useState(true),
    [refreshing, setRefreshing] = useState(false),
    [error, setError] = useState<string | null>(null),
    [updated, setUpdated] = useState<string | null>(null);
  const inFlight = useRef(false),
    generation = useRef(0),
    mounted = useRef(false);
  const refresh = useCallback(
    async (signal?: AbortSignal, initial = false) => {
      if (inFlight.current) return;
      inFlight.current = true;
      const at = generation.current;
      initial ? setLoading(true) : setRefreshing(true);
      setError(null);
      try {
        const data = await requestJson<Overview>(
          `${endpoint}/api/maintainer/overview`,
          { failure: sayNow("maint.loadFailed"), signal },
        );
        if (!signal?.aborted && mounted.current && at === generation.current) {
          setOverview(data);
          setUpdated(new Date().toISOString());
        }
      } catch (cause) {
        if (!signal?.aborted && mounted.current && at === generation.current)
          setError(plainText(cause, sayNow("maint.loadFailed")));
      } finally {
        if (at === generation.current) {
          inFlight.current = false;
          if (mounted.current && !signal?.aborted) {
            setLoading(false);
            setRefreshing(false);
          }
        }
      }
    },
    [endpoint],
  );
  useEffect(() => {
    if (view !== "overview") return;
    generation.current++;
    mounted.current = true;
    inFlight.current = false;
    const controller = new AbortController();
    void refresh(controller.signal, true);
    const timer = window.setInterval(() => void refresh(), REFRESH_INTERVAL_MS);
    return () => {
      mounted.current = false;
      generation.current++;
      inFlight.current = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [refresh, view]);
  const number = (n: number) =>
      new Intl.NumberFormat(
        language === "th" ? "th-TH-u-nu-latn" : "en-GB",
      ).format(n),
    count = (value: number | null | undefined) => countWord(value, number, say);
  const voiceProblems = voiceProblemText(say, overview?.voiceProblems, number);
  const services = overview?.services,
    counts = overview?.counts;
  const serviceCards = [
    { key: "api", title: say("maint.api"), value: services?.api },
    {
      key: "database",
      title: say("maint.database"),
      value: services?.database,
    },
    {
      key: "realtime",
      title: say("maint.realtime"),
      value: services?.realtime,
    },
    { key: "voice", title: say("maint.voice"), value: services?.voice },
  ];
  const countCards = [
    [say("maint.accounts"), counts?.accounts],
    [say("maint.pausedAccounts"), counts?.suspendedAccounts],
    [say("maint.offices"), counts?.offices],
    [say("maint.activeOffices"), counts?.activeOffices],
    [say("maint.activity24"), counts?.officeActivity24h],
  ] as const;
  if (view === "platform")
    return (
      <section className="mw-panel">
        <div className="mw-heading">
          <div>
            <h2>{say("maint.switches")}</h2>
            <p>{say("maint.switchEffect")}</p>
          </div>
        </div>
        <PlatformSwitches
          endpoint={endpoint}
          onOfficeCreationChange={onOfficeCreationChange}
        />
        <HelpContactForm endpoint={endpoint} />
      </section>
    );
  return (
    <section className="mw-panel" aria-labelledby="maintainer-system-title">
      <div className="mw-heading">
        <h2 id="maintainer-system-title">{say("maint.services")}</h2>
        <div className="mw-actions">
          <span>
            {refreshing
              ? say("maint.refreshing")
              : updated
                ? say("maint.updated", { time: write.time(updated) })
                : say("maint.notUpdated")}
          </span>
          <Button
            icon="undo"
            word={say("maint.refresh")}
            busy={loading || refreshing}
            onPress={() => void refresh(undefined, !overview)}
          />
        </div>
      </div>
      {error && (
        <div className="mw-feedback" role="alert">
          <p>
            {say("maint.loadFailed")}{" "}
            {say(overview ? "maint.older" : "maint.healthUnknown")}
          </p>
          <details>
            <summary>{say("maint.technical")}</summary>
            {serverText(error)}
          </details>
          <Button
            word={say("maint.retry")}
            busy={refreshing}
            onPress={() => void refresh(undefined, !overview)}
          />
        </div>
      )}
      {loading && !overview ? (
        <p role="status">{say("maint.loading")}</p>
      ) : (
        overview && (
          <>
            <div className="mw-grid" aria-label={say("maint.services")}>
              {serviceCards.map((service) => (
                <article className="mw-card" key={service.key}>
                  <h3>{service.title}</h3>
                  <span className="mw-status">
                    <Icon
                      name={
                        serviceTone(service.value?.status) === "healthy"
                          ? "tick"
                          : "warn"
                      }
                    />
                    {serviceWord(say, service.value?.status)}
                  </span>
                  {service.key === "realtime" && (
                    <>
                      <p>
                        {say("maint.rooms", {
                          count: count(service.value?.activeRooms),
                        })}
                      </p>
                      <p>
                        {say("maint.participants", {
                          count: count(service.value?.activeParticipants),
                        })}
                      </p>
                    </>
                  )}
                  {service.key === "voice" &&
                    voiceServerText(
                      say,
                      service.value?.status,
                      service.value?.silentSinceMs,
                      write.time,
                    ) && (
                      <p>
                        {voiceServerText(
                          say,
                          service.value?.status,
                          service.value?.silentSinceMs,
                          write.time,
                        )}
                      </p>
                    )}
                </article>
              ))}
            </div>
            <div className="mw-grid">
              {countCards.map(([label, value]) => (
                <article className="mw-card" key={label}>
                  <span>{label}</span>
                  <strong className="mw-count-value">{count(value)}</strong>
                </article>
              ))}
              <article className="mw-card">
                <span>{voiceProblems.label}</span>
                <strong className="mw-count-value">
                  {voiceProblems.value}
                </strong>
                {voiceProblems.blocked && <p>{voiceProblems.blocked}</p>}
              </article>
              <article className="mw-card">
                <span>
                  {say("maint.serverErrors", {
                    minutes: count(overview.recentErrors?.windowMinutes),
                  })}
                </span>
                <strong className="mw-count-value">
                  {overview.recentErrors?.complete === false
                    ? say("maint.partial", {
                        count: count(overview.recentErrors.count),
                      })
                    : count(overview.recentErrors?.count)}
                </strong>
              </article>
            </div>
          </>
        )
      )}
    </section>
  );
}
