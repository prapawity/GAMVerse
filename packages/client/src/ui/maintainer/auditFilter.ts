export type AuditFilter = { action: string; targetId: string };

export function normalizedAuditFilter(value: AuditFilter): AuditFilter {
  return { action: value.action.trim(), targetId: value.targetId.trim() };
}

export function auditFilterChanged(draft: AuditFilter, applied: AuditFilter): boolean {
  const next = normalizedAuditFilter(draft);
  return next.action !== applied.action || next.targetId !== applied.targetId;
}

export function auditFilterQuery(value: AuditFilter): string {
  const filters = normalizedAuditFilter(value);
  const query = new URLSearchParams();
  if (filters.action) query.set("action", filters.action);
  if (filters.targetId) query.set("targetId", filters.targetId);
  return query.toString();
}
