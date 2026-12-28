import { useLayoutEffect, useRef, useState } from "react";
import { DIAGNOSTIC_RETENTION_DAYS, SERVER_DIAGNOSTIC_CODES } from "@gammyverse/shared";
import { Button, TextField } from "../kit";
import { IconButton } from "../kit/IconButton";
import { useDayWriter } from "../words/useDayWriter";
import { useWords } from "../words/useWords";
import { DiagnosticEventCard } from "./DiagnosticEventCard";
import { diagnosticEvent, diagnosticPage, DIAGNOSTIC_SOURCES, EVENTS_PER_PAGE } from "./diagnosticView";
import { useDiagnosticPages } from "./useDiagnosticPages";

export function MaintainerDiagnosticsPanel({ endpoint }: { endpoint: string }) {
  const say = useWords(), date = useDayWriter();
  const { batch, index, loading, turn, error, refresh, previous, next, setIndex } = useDiagnosticPages(endpoint);
  const [source, setSource] = useState(""), [event, setEvent] = useState(""), [office, setOffice] = useState("");
  const page = diagnosticPage(batch?.items ?? [], batch?.location.firstPage ?? 1, index, { source, event, office }, say("diag.shared"));
  const results = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (!turn) return;
    results.current?.focus({ preventScroll: true });
    results.current?.scrollIntoView({ block: "start" });
  }, [turn]);

  return <section className="mw-panel diag-panel" aria-labelledby="diag-heading">
    <div className="mw-heading">
      <div>
        <h2 id="diag-heading">{say("diag.title", { days: DIAGNOSTIC_RETENTION_DAYS })}</h2>
        <p className="mw-muted">{say("diag.scope")}</p>
      </div>
      <IconButton icon="turn" busy={loading} word={say("diag.refresh")} onPress={refresh} />
    </div>
    <details className="diag-how">
      <summary>{say("diag.collection")}</summary>
      <p>{say("diag.privacy")}</p>
      <p>{say("diag.limits")}</p>
    </details>
    {loading && <p role="status">{say("diag.loading")}</p>}
    {!loading && error && <p className="mw-feedback" role="alert">{say(error)} {batch && say("diag.stale")}</p>}
    {batch && <p className="mw-muted">{say("diag.updated", { time: date.time(batch.updatedAt) })}</p>}
    <div className="diag-filters">
      <label>{say("diag.source")}
        <select value={source} onChange={e => setSource(e.target.value)}>
          <option value="">{say("diag.allSources")}</option>
          {(["api", "realtime"] as const).map(id => <option key={id} value={id}>{say(DIAGNOSTIC_SOURCES[id])}</option>)}
        </select>
      </label>
      <label>{say("diag.kind")}
        <select value={event} onChange={e => setEvent(e.target.value)}>
          <option value="">{say("diag.allEvents")}</option>
          {SERVER_DIAGNOSTIC_CODES.map(id => <option key={id} value={id}>{diagnosticEvent(say, id)}</option>)}
        </select>
      </label>
      <TextField label={say("diag.office")} hint={say("diag.shared")} value={office} onChange={setOffice} exact />
    </div>
    <p className="mw-muted">{say("diag.filter")}</p>
    {batch && <p className="diag-results" ref={results} role="status" tabIndex={-1}>
      {batch.items.length ? say("diag.results", { page: page.page, shown: page.visible.length, count: page.count })
        : say(batch.location.previous ? "diag.noOlder" : "diag.empty")}
    </p>}
    {batch && batch.items.length > 0 && <>
      {!page.visible.length ? <p>{say("diag.none")}</p> :
        <ol className="diag-list">{page.visible.map(item => <DiagnosticEventCard key={item.id} item={item} />)}</ol>}
    </>}
    {batch && (batch.items.length > 0 || batch.location.previous) &&
      <nav className="diag-pages mw-actions" aria-label={say("diag.paging")}>
        <Button word={say("pages.previous")} stopped={loading || page.page === 1} onPress={previous} />
        {Array.from({ length: page.pages }, (_, position) => {
          const number = page.firstPage + position;
          return <button type="button" className="k-btn" key={number} aria-label={say("diag.page", { page: number })}
            aria-current={index === position ? "page" : undefined} disabled={loading} onClick={() => setIndex(position)}>{number}</button>;
        })}
        <Button word={say("pages.next")} stopped={loading || (index >= page.pages - 1 && !batch.nextCursor)} onPress={next} />
        <p className="mw-muted">{say("diag.perPage", { count: EVENTS_PER_PAGE })}</p>
      </nav>}
  </section>;
}
