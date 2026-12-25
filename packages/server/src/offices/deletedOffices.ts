import type { Pool } from "pg";
import { recordAuditEvent } from "../infra/audit.js";
import { database } from "../infra/db.js";
import { DELETED_OFFICE_UNDO_DAYS } from "../infra/housekeeping.js";
import { OfficeActionError } from "./officeActionError.js";

export type DeletedOffice = { id: string; name: string; ownerUsername: string; deletedAt: string; removedAt: string };
const STORAGE_REQUIRED = "Office management requires PostgreSQL.";

/**
 * Hides the office for everybody and closes it. Nothing is removed yet: the hourly clean-up (infra/housekeeping.ts)
 * does that after DELETED_OFFICE_UNDO_DAYS, and until then the owner or a maintainer can bring it back.
 */
export async function deleteOffice(actor: string, isMaintainer: boolean, officeId: string, store: Pool | null = database) {
  if (!store) throw new Error(STORAGE_REQUIRED);
  const client = await store.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ owner_username: string }>("SELECT owner_username FROM app_offices WHERE id = $1 AND archived_at IS NULL FOR UPDATE", [officeId]);
    const office = result.rows[0];
    if (!office) throw new OfficeActionError(404, "Office not found.");
    if (!isMaintainer && office.owner_username !== actor) throw new OfficeActionError(403, "Only the office owner can delete this office.");
    await client.query("UPDATE app_offices SET archived_at = now(), purge_after = now() + $2 * interval '1 day' WHERE id = $1", [officeId, DELETED_OFFICE_UNDO_DAYS]);
    await recordAuditEvent(client, { actorUsername: actor, action: "office.deleted", targetType: "office", targetId: officeId });
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

/** Offices that can still be brought back: the person's own, or all of them for a maintainer. */
export async function listDeletedOffices(username: string, isMaintainer: boolean, store: Pool | null = database): Promise<DeletedOffice[]> {
  if (!store) return [];
  const result = await store.query<{ id: string; name: string; owner_username: string; archived_at: Date; purge_after: Date }>(
    `SELECT id, name, owner_username, archived_at, purge_after FROM app_offices
     WHERE archived_at IS NOT NULL AND purge_after > now() AND ($2::boolean OR owner_username = $1) ORDER BY archived_at DESC`, [username, isMaintainer]);
  return result.rows.map((row) => ({ id: row.id, name: row.name, ownerUsername: row.owner_username.startsWith("former:") ? "Former owner" : row.owner_username, deletedAt: row.archived_at.toISOString(), removedAt: row.purge_after.toISOString() }));
}

export async function restoreDeletedOffice(actor: string, isMaintainer: boolean, officeId: string, store: Pool | null = database) {
  if (!store) throw new Error(STORAGE_REQUIRED);
  const client = await store.connect();
  try {
    await client.query("BEGIN");
    const restored = await client.query<{ name: string }>(
      `UPDATE app_offices SET archived_at = NULL, purge_after = NULL, last_activity_at = now()
       WHERE id = $1 AND archived_at IS NOT NULL AND purge_after > now() AND ($3::boolean OR owner_username = $2) RETURNING name`, [officeId, actor, isMaintainer]);
    if (!restored.rows[0]) throw new OfficeActionError(404, "This office can no longer be brought back.");
    await recordAuditEvent(client, { actorUsername: actor, action: "office.restored", targetType: "office", targetId: officeId });
    await client.query("COMMIT");
    return restored.rows[0].name;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
