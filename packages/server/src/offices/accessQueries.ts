import type { Pool } from "pg";
import { database } from "../infra/db.js";
import { tokenHash } from "../infra/tokenHash.js";
import type { PersonInside } from "./accessCheck.js";

type Row = { token_hash: string; username: string; is_maintainer: boolean; owner_username: string; membership_role: string | null };

/** The same rules as getSession and getOfficeRole, in one query for a whole office. It extends no sign-in. */
export async function readRolesInside(officeId: string, people: readonly PersonInside[], store: Pick<Pool, "query"> | null = database): Promise<Map<string, string>> {
  const roles = new Map<string, string>();
  if (!store || !people.length) return roles;
  const { rows } = await store.query<Row>(
    `SELECT sessions.token_hash, users.username, users.is_maintainer, offices.owner_username, memberships.role AS membership_role
     FROM app_sessions sessions
     JOIN app_users users USING (username)
     JOIN app_offices offices ON offices.id = $1 AND offices.archived_at IS NULL
     LEFT JOIN app_office_memberships memberships ON memberships.office_id = offices.id AND memberships.username = users.username
     WHERE sessions.token_hash = ANY($2) AND sessions.revoked_at IS NULL AND sessions.expires_at > now() AND users.suspended_at IS NULL`,
    [officeId, people.map(person => tokenHash(person.token))]);
  const byToken = new Map(rows.map(row => [row.token_hash, row]));
  for (const { sessionId, username, token } of people) {
    const row = byToken.get(tokenHash(token));
    if (row?.username !== username) continue;
    const role = row.is_maintainer ? "maintainer" : row.owner_username === username ? "owner" : row.membership_role;
    if (role) roles.set(sessionId, role);
  }
  return roles;
}
