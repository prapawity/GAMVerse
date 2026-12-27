import { useId, type FormEvent } from "react";
import { Icon, TextField } from "../kit";
import { IconButton } from "../kit/IconButton";
import { useWords } from "../words/useWords";
import { AUDIT_ACTIONS, auditWord } from "./maintainerView";
import { auditFilterChanged, type AuditFilter } from "./auditFilter";

interface Props {
  action: string;
  target: string;
  applied: AuditFilter;
  busy: boolean;
  onAction(value: string): void;
  onTarget(value: string): void;
  onApply(event: FormEvent): void;
  onClear(): void;
}

export function AuditFilters(props: Props) {
  const say = useWords(), actionId = useId();
  const active = Boolean(props.applied.action || props.applied.targetId);
  const changed = auditFilterChanged({ action: props.action, targetId: props.target }, props.applied);
  return <details className="mw-audit-filters">
    <summary aria-label={say("maint.filterAudit")} title={say("maint.filterAudit")}>
      <span className="k-tool-button" aria-hidden="true"><Icon name="filter" /></span>
      {active && <span className="mw-audit-filter-summary" role="status">
        {[props.applied.action && auditWord(say, props.applied.action), props.applied.targetId].filter(Boolean).join(" · ")}
      </span>}
    </summary>
    <form className="mw-filter" onSubmit={event => {
      if (props.busy || !changed) { event.preventDefault(); return; }
      props.onApply(event);
    }} role="search" aria-label={say("maint.filterAudit")}>
    <div className="k-text-field">
      <label htmlFor={actionId}>{say("maint.action")}</label>
      <div className="k-field"><select id={actionId} value={props.action} onChange={event => props.onAction(event.target.value)}>
        <option value="">{say("maint.allActions")}</option>
        {AUDIT_ACTIONS.map(action => <option key={action} value={action}>{auditWord(say, action)}</option>)}
      </select><Icon name="down" /></div>
    </div>
    <TextField label={say("maint.targetExact")} value={props.target} onChange={props.onTarget} hint={say("maint.targetHint")} />
    <div className="mw-actions">
      <IconButton submit icon="tick" word={say("maint.applyAuditFilters")} busy={props.busy} stopped={!changed} />
      {(active || props.action || props.target) && <IconButton icon="close" word={say("maint.clearAuditFilters")} busy={props.busy} onPress={props.onClear} />}
    </div>
  </form></details>;
}
