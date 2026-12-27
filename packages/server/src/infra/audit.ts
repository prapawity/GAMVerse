import type { PoolClient } from "pg";
import { database } from "./db.js";

/** By age, not by count: with a count, anybody who writes many rows pushes the important ones out. */
const AUDIT_RETENTION_MONTHS = 24;
const MAX_AUDIT_PAGE_SIZE = 200;

export type AuditMetadata = Record<string, string | number | boolean | null>;
export type AuditQueryable = Pick<PoolClient, "query">;
export type MaintainerAuditEvent = {
  id: string;
  actorUsername: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata: AuditMetadata;
  occurredAt: string;
};

const AUDIT_METADATA_ALLOWLIST: Record<string, readonly string[]> = {
  "desk.assigned": ["desksVersion"],
  "office_invite.issued": ["role", "inviteType"],
  "office_member.role_changed": ["officeId", "fromRole", "toRole"],
  "office_member.removed": ["officeId", "previousRole", "revokedLinks"],
  "office_member.joined": ["officeId", "via"],
  "office.owner_changed": ["fromOwner", "toOwner"],
  "office.version_restored": ["kind", "version"],
  "account.suspended": [],
  "account.reactivated": [],
  "account.role_changed": ["fromRole", "toRole"],
  "platform.feature_changed": ["feature", "enabled"],
};

function allowlistedMetadata(action: string, metadata: AuditMetadata = {}): AuditMetadata {
  const allowedKeys = AUDIT_METADATA_ALLOWLIST[action] ?? [];
  const allowed: AuditMetadata = {};
  for (const key of allowedKeys) {
    const value = metadata[key];
    if (value === null || typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))) allowed[key] = value;
    else if (typeof value === "string") allowed[key] = value.slice(0, 200);
  }
  return allowed;
}

export function normalizeMaintainerAuditOptions(options: {
  limit?: number;
  offset?: number;
  action?: string;
  targetType?: string;
  targetId?: string;
} = {}) {
  const limit = typeof options.limit === "number" && Number.isFinite(options.limit)
    ? Math.max(1, Math.min(MAX_AUDIT_PAGE_SIZE, Math.floor(options.limit)))
    : 50;
  const offset = typeof options.offset === "number" && Number.isFinite(options.offset)
    ? Math.max(0, Math.min(9_999, Math.floor(options.offset)))
    : 0;
  return {
    limit,
    offset,
    action: options.action?.trim().slice(0, 80) || null,
    targetType: options.targetType?.trim().slice(0, 80) || null,
    targetId: options.targetId?.trim().slice(0, 200) || null,
  };
}

/** Records only caller-constructed, allowlisted metadata. Never pass request bodies or credentials. */
export async function recordAuditEvent(
  queryable: AuditQueryable,
  event: { actorUsername: string; action: string; targetType: string; targetId: string; metadata?: AuditMetadata },
) {
  const metadata = allowlistedMetadata(event.action, event.metadata);
  await queryable.query(
    `INSERT INTO app_maintainer_audit(actor_username, action, target_type, target_id, metadata)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [event.actorUsername, event.action, event.targetType, event.targetId, JSON.stringify(metadata)],
  );
}

/** Runs in the hourly clean-up, never while something is being recorded. */
export async function pruneAuditEvents(queryable: AuditQueryable) {
  const result = await queryable.query("DELETE FROM app_maintainer_audit WHERE occurred_at < now() - ($1::integer * interval '1 month')", [AUDIT_RETENTION_MONTHS]);
  return result.rowCount ?? 0;
}

export async function listMaintainerAuditEvents(options: {
  limit?: number;
  offset?: number;
  action?: string;
  targetType?: string;
  targetId?: string;
} = {}, queryable: AuditQueryable | null = database): Promise<MaintainerAuditEvent[]> {
  if (!queryable) return [];
  const { limit, offset, action, targetType, targetId } = normalizeMaintainerAuditOptions(options);
  const result = await queryable.query<{
    id: string;
    actor_username: string;
    action: string;
    target_type: string;
    target_id: string;
    metadata: AuditMetadata;
    occurred_at: Date;
  }>(
    `SELECT id::text, actor_username, action, target_type, target_id, metadata, occurred_at
     FROM app_maintainer_audit
     WHERE ($1::text IS NULL OR action = $1)
       AND ($2::text IS NULL OR target_type = $2)
       AND ($3::text IS NULL OR target_id = $3)
     ORDER BY occurred_at DESC, id DESC
     LIMIT $4 OFFSET $5`,
    [action, targetType, targetId, limit, offset],
  );
  return result.rows.map((row) => ({
    id: row.id,
    actorUsername: row.actor_username,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    metadata: row.metadata,
    occurredAt: row.occurred_at.toISOString(),
  }));
}
