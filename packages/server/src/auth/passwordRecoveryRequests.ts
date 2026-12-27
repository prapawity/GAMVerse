import { normalizeAccountUsername } from "@gammyverse/shared";
import { database } from "../infra/db.js";

export const RECOVERY_REQUEST_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
export const RECOVERY_REQUEST_LIST_LIMIT_ITEMS = 100;

/** Store only existing accounts. The public response never discloses the match. */
export async function requestPasswordRecovery(value: unknown): Promise<void> {
  if (!database) throw new Error("Password recovery requires the PostgreSQL database.");
  const username = normalizeAccountUsername(value);
  if (!username) return;
  await database.query(`INSERT INTO app_password_recovery_requests(username, expires_at)
    SELECT username, $2 FROM app_users WHERE username = $1
    ON CONFLICT (username) DO UPDATE SET requested_at = now(), expires_at = EXCLUDED.expires_at
    WHERE app_password_recovery_requests.expires_at <= now()`,
  [username, new Date(Date.now() + RECOVERY_REQUEST_LIFETIME_MS)]);
}

export async function listPasswordRecoveryRequests(): Promise<{ username: string; requestedAt: string }[]> {
  if (!database) return [];
  const { rows } = await database.query<{ username: string; requested_at: Date }>(
    "SELECT username, requested_at FROM app_password_recovery_requests WHERE expires_at > now() ORDER BY requested_at LIMIT $1", [RECOVERY_REQUEST_LIST_LIMIT_ITEMS]);
  return rows.map(row => ({ username: row.username, requestedAt: row.requested_at.toISOString() }));
}
