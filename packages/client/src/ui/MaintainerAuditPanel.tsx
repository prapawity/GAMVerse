import { useState, type FormEvent } from "react";
import { Button, TextField } from "./kit";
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
    new URLSearchParams(filters).toString(),
  );
  const apply = (event: FormEvent) => {
    event.preventDefault();
    collection.setPage(1);
    setFilters({ action: actionInput.trim(), targetId: targetInput.trim() });
  };
  return (
    <section className="mw-panel" aria-labelledby="maintainer-audit-title">
      <div className="mw-heading">
        <h2 id="maintainer-audit-title">{say("maint.audit")}</h2>
        <CountChip total={collection.total} />
      </div>
      <LobbyCollectionSearch label={say("maint.audit")} {...collection} />
      <form
        className="mw-filter"
        onSubmit={apply}
        role="search"
        aria-label={say("maint.filterAudit")}
      >
        <TextField
          label={say("maint.action")}
          value={actionInput}
          onChange={setActionInput}
          hint={say("maint.actionHint")}
        />
        <TextField
          label={say("maint.target")}
          value={targetInput}
          onChange={setTargetInput}
          hint={say("maint.targetHint")}
        />
        <Button submit word={say("maint.filter")} busy={collection.loading} />
        {(filters.action || filters.targetId) && (
          <Button
            word={say("maint.clear")}
            busy={collection.loading}
            onPress={() => {
              setActionInput("");
              setTargetInput("");
              collection.setPage(1);
              setFilters({ action: "", targetId: "" });
            }}
          />
        )}
      </form>
      <LobbyCollectionFeedback {...collection} />
      {collection.known &&
        (collection.items.length === 0 ? (
          <p>{say("maint.auditEmpty")}</p>
        ) : (
          <ol className="mw-list">
            {collection.items.map((event) => (
              <li className="mw-audit-row" key={event.id}>
                <strong>{auditWord(say, event.action)}</strong>
                <span>
                  {say("maint.by", { name: event.actorUsername })} ·{" "}
                  {event.targetId}
                </span>
                <code className="mw-raw">
                  {event.action} · {event.targetType}
                </code>
                <time dateTime={event.occurredAt}>
                  {readableDate(event.occurredAt, write.time, say)}
                </time>
              </li>
            ))}
          </ol>
        ))}
      <LobbyCollectionPagination label={say("maint.audit")} {...collection} />
    </section>
  );
}
