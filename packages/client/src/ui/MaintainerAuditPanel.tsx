import { useState, type FormEvent } from "react";
import { AuditFilters } from "./maintainer/AuditFilters";
import { auditFilterQuery, normalizedAuditFilter } from "./maintainer/auditFilter";
import { useLobbyCollection } from "./lobby/useLobbyCollection";
import {
  CountChip,
  LobbyCollectionSearch,
  LobbyCollectionPagination,
  LobbyCollectionFeedback,
} from "./lobby/LobbyCollectionControls";
import { auditWord, readableDate } from "./maintainer/maintainerView";
import { useWords } from "./words/useWords";
import { useDayWriter } from "./words/useDayWriter";
type AuditEvent = {
  id: string;
  actorUsername: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown> | null;
  occurredAt: string;
};
export function MaintainerAuditPanel({ endpoint }: { endpoint: string }) {
  const say = useWords(),
    write = useDayWriter(),
    [actionInput, setActionInput] = useState(""),
    [targetInput, setTargetInput] = useState(""),
    [filters, setFilters] = useState({ action: "", targetId: "" });
  const collection = useLobbyCollection<AuditEvent>(
    endpoint,
    "/api/maintainer/audit",
    "events",
    undefined,
    auditFilterQuery(filters),
  );
  const apply = (event: FormEvent) => {
    event.preventDefault();
    collection.setPage(1);
    setFilters(normalizedAuditFilter({ action: actionInput, targetId: targetInput }));
  };
  return (
    <section className="mw-panel mw-audit" aria-labelledby="maintainer-audit-title" aria-busy={collection.loading}>
      <div className="mw-collection-toolbar"><div className="mw-heading">
        <h2 id="maintainer-audit-title">{say("maint.audit")}</h2>
        <CountChip total={collection.loading ? null : collection.total} />
      </div>
      <LobbyCollectionSearch label={say("maint.audit")} {...collection} />
      </div>
      <AuditFilters action={actionInput} target={targetInput} applied={filters} busy={collection.loading}
        onAction={setActionInput} onTarget={setTargetInput} onApply={apply} onClear={() => {
          setActionInput("");
          setTargetInput("");
          collection.setPage(1);
          setFilters({ action: "", targetId: "" });
        }} />
      <LobbyCollectionFeedback {...collection} />
      {collection.loading && collection.known && <p role="status">{say("maint.loading")}</p>}
      {collection.known && !collection.loading &&
        (collection.items.length === 0 ? (
          <p>{say("maint.auditEmpty")}</p>
        ) : (
          <ol className="mw-list">
            {collection.items.map((event) => (
              <li className="mw-audit-row" key={event.id}>
                <div className="mw-audit-content"><strong>{auditWord(say, event.action)}</strong>
                <span className="mw-muted">
                  {say("maint.by", { name: event.actorUsername })} ·{" "}
                  {event.targetId}
                </span></div>
                <time dateTime={event.occurredAt}>
                  {readableDate(event.occurredAt, write.time, say)}
                </time>
                <details className="mw-audit-details"><summary>{say("maint.auditDetails")}</summary><code className="mw-raw">{event.action} · {event.targetType}</code></details>
              </li>
            ))}
          </ol>
        ))}
      {!collection.loading && <LobbyCollectionPagination label={say("maint.audit")} {...collection} />}
    </section>
  );
}
