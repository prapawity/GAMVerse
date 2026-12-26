import type { DiagnosticItem } from "@gammyverse/shared";
import { useDayWriter } from "../words/useDayWriter";
import { useWords } from "../words/useWords";
import { diagnosticEvent, DIAGNOSTIC_SOURCES, measurements } from "./diagnosticView";

export function DiagnosticEventCard({ item }: { item: DiagnosticItem }) {
  const say = useWords(), date = useDayWriter();
  return <li className="mw-card diag-event">
    <div className="diag-when">
      <time dateTime={item.occurredAt}>{date.time(item.occurredAt)}</time>
      <strong>{say(DIAGNOSTIC_SOURCES[item.source])}</strong>
    </div>
    <div>
      <h3>{diagnosticEvent(say, item.code)}</h3>
      {item.metrics.serverEvent && <p>{item.metrics.serverEvent}</p>}
      <p className="mw-muted">{item.officeId ? say("diag.office") + " " + item.officeId : say("diag.shared")}</p>
    </div>
    <div>{measurements(say, item.metrics).map(line => <p key={line}>{line}</p>)}</div>
    <details>
      <summary>{say("diag.details", { id: item.id })}</summary>
      <dl className="diag-evidence">
        <dt>{say("diag.utc")}</dt><dd>{item.occurredAt}</dd>
        <dt>{say("diag.code")}</dt><dd>{item.code}</dd>
      </dl>
      <pre dir="ltr">{JSON.stringify(item, null, 2)}</pre>
    </details>
  </li>;
}
