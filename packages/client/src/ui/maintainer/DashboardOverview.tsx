import type { VoiceProblemCounts } from "@gammyverse/shared";
import { useShownSettings } from "../../settings/browserSettings";
import { Icon, type IconName } from "../kit";
import { useDayWriter } from "../words/useDayWriter";
import { useWords } from "../words/useWords";
import { countWord, serviceTone, serviceWord, voiceProblemText, voiceServerText } from "./maintainerView";

type Service = { status?: string | null; activeRooms?: number | null; activeParticipants?: number | null; silentSinceMs?: number | null };
export type MaintainerOverview = {
  services?: { api?: Service | null; database?: Service | null; realtime?: Service | null; voice?: Service | null } | null;
  counts?: { accounts?: number | null; suspendedAccounts?: number | null; offices?: number | null; activeOffices?: number | null; officeActivity24h?: number | null } | null;
  voiceProblems?: VoiceProblemCounts | null;
  recentErrors?: { count?: number | null; windowMinutes?: number | null; complete?: boolean | null } | null;
};

/** A snapshot of reported values. Missing observations remain explicitly unknown. */
export function DashboardOverview({ overview }: { overview: MaintainerOverview }) {
  const say = useWords(), write = useDayWriter(), { language } = useShownSettings();
  const number = (value: number) => new Intl.NumberFormat(language === "th" ? "th-TH-u-nu-latn" : "en-GB").format(value);
  const count = (value: number | null | undefined) => countWord(value, number, say);
  const unknown = say("maint.unknown"), services = overview.services, counts = overview.counts;
  const metrics = [
    { label: say("maint.accounts"), value: counts?.accounts, icon: "people" as const, secondary: `${say("maint.pausedAccounts")} ${count(counts?.suspendedAccounts)}` },
    { label: say("maint.offices"), value: counts?.offices, icon: "office" as const },
    { label: say("maint.activeOffices"), value: counts?.activeOffices, icon: "map" as const },
    { label: say("maint.connections"), value: services?.realtime?.activeParticipants, icon: "link" as const },
  ];
  const states: { key: string; label: string; value: Service | null | undefined; icon: IconName }[] = [
    { key: "api", label: say("maint.api"), value: services?.api, icon: "screen" },
    { key: "database", label: say("maint.database"), value: services?.database, icon: "sheet" },
    { key: "realtime", label: say("maint.realtime"), value: services?.realtime, icon: "office" },
    { key: "voice", label: say("maint.voice"), value: services?.voice, icon: "sound" },
  ];
  const voice = voiceProblemText(say, overview.voiceProblems, number);
  const incidents = [
    { label: say("maint.activity24"), value: count(counts?.officeActivity24h) },
    { label: voice.label, value: voice.value, detail: voice.blocked },
    { label: say("maint.serverErrors", { minutes: count(overview.recentErrors?.windowMinutes) }), value: overview.recentErrors?.complete === false ? say("maint.partial", { count: count(overview.recentErrors.count) }) : count(overview.recentErrors?.count) },
  ];
  return <div className="mw-dashboard-content">
    <div className="mw-dashboard-metrics" aria-label={say("maint.totals")}>
      {metrics.map((metric) => {
        const value = count(metric.value);
        return <article className="mw-dashboard-metric" key={metric.label}>
          <div className="mw-dashboard-metric-heading"><h2>{metric.label}</h2><Icon name={metric.icon} /></div>
          <strong className={`mw-dashboard-value${value === unknown ? " is-unknown" : ""}`}>{value}</strong>
          {metric.secondary && <p>{metric.secondary}</p>}
        </article>;
      })}
    </div>
    <div className="mw-dashboard-columns">
      <section className="mw-dashboard-section" aria-labelledby="maintainer-services-title">
        <h2 id="maintainer-services-title">{say("maint.services")}</h2>
        <ul className="mw-dashboard-services">{states.map((service) => {
          const tone = serviceTone(service.value?.status), silence = service.key === "voice" ? voiceServerText(say, service.value?.status, service.value?.silentSinceMs, write.time) : null;
          return <li key={service.key}>
            <span className="mw-dashboard-service-icon"><Icon name={service.icon} /></span>
            <div className="mw-dashboard-service-name"><h3>{service.label}</h3>{service.key === "realtime" && <p>{say("maint.rooms", { count: count(service.value?.activeRooms) })}</p>}{silence && <p className="mw-dashboard-outage">{silence}</p>}</div>
            <span className="mw-dashboard-state" data-tone={tone}><Icon name={tone === "healthy" ? "tick" : tone === "unknown" ? "info" : "warn"} />{serviceWord(say, service.value?.status)}</span>
          </li>;
        })}</ul>
      </section>
      <section className="mw-dashboard-section" aria-labelledby="maintainer-incidents-title">
        <h2 id="maintainer-incidents-title">{say("maint.incidents")}</h2>
        <dl className="mw-dashboard-incidents">{incidents.map((incident) => <div key={incident.label}><dt>{incident.label}</dt><dd className={incident.value === unknown ? "is-unknown" : undefined}>{incident.value}</dd>{incident.detail && <dd className="mw-dashboard-incident-detail">{incident.detail}</dd>}</div>)}</dl>
      </section>
    </div>
  </div>;
}
