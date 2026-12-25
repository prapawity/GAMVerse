import type { Pool } from "pg";
import { normalizeAccountUsername } from "@gammyverse/shared";
import { recordAuditEvent } from "../infra/audit.js";
import { database } from "../infra/db.js";
import { lockOfficeMembers } from "./membershipLock.js";
import { OfficeActionError } from "./officeActionError.js";

const ACCESS_DENIED = "Only the office owner or a maintainer can hand over this office.";

/** Hands the office to one of its members. The former owner stays as an admin. */
export async function handOverOffice(actor: string, isMaintainer: boolean, officeId: string, targetValue: unknown, store: Pool | null = database) {
  if (!store) throw new Error("Office management requires PostgreSQL.");
  const target = normalizeAccountUsername(targetValue);
  if (!target) throw new OfficeActionError(400, "Choose a member of this office.");
  const client = await store.connect();
  try {
    await client.query("BEGIN");
    await lockOfficeMembers(client, officeId);
    const office = (await client.query<{ owner_username: string }>("SELECT owner_username FROM app_offices WHERE id = $1 AND archived_at IS NULL", [officeId])).rows[0];
    if (!office || !isMaintainer && office.owner_username !== actor) throw new OfficeActionError(403, ACCESS_DENIED);
    if (office.owner_username === target) throw new OfficeActionError(409, "This person owns the office already.");
    const member = (await client.query<{ suspended: boolean }>(
      `SELECT users.suspended_at IS NOT NULL AS suspended FROM app_office_memberships members JOIN app_users users USING (username)
       WHERE members.office_id = $1 AND members.username = $2 FOR UPDATE OF members`, [officeId, target])).rows[0];
    if (!member) throw new OfficeActionError(400, "Choose a member of this office.");
    if (member.suspended) throw new OfficeActionError(409, "This account is suspended.");
    // The trigger on app_offices (migration 043) refuses every change of the owner without this.
    await client.query("SELECT set_config('gamverse.office_handover', $1, true)", [officeId]);
    await client.query("UPDATE app_offices SET owner_username = $2, last_activity_at = now() WHERE id = $1", [officeId, target]);
    await client.query("DELETE FROM app_office_memberships WHERE office_id = $1 AND username = $2", [officeId, target]);
    await client.query(
      `INSERT INTO app_office_memberships(office_id, username, role, added_by) SELECT $1, username, 'admin', $3 FROM app_users WHERE username = $2
       ON CONFLICT (office_id, username) DO UPDATE SET role = 'admin'`, [officeId, office.owner_username, target]);
    await recordAuditEvent(client, { actorUsername: actor, action: "office.owner_changed", targetType: "office", targetId: officeId, metadata: { fromOwner: office.owner_username, toOwner: target } });
    await client.query("COMMIT");
    return { formerOwner: office.owner_username, owner: target };
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
