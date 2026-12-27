import { randomBytes } from "node:crypto";
import { isLinkToken, normalizeAccountUsername } from "@gammyverse/shared";
import { recordAuditEvent } from "../infra/audit.js";
import { database } from "../infra/db.js";
import { tokenHash } from "../infra/tokenHash.js";
import { signInsEnded } from "./endedSignIns.js";
import { newPasswordHash, validPassword } from "./passwordHash.js";

export const RESET_LINK_LIFETIME_MS = 15 * 60 * 1000;
export const RESET_LINK_ENDED = "This link has run out. Ask the person who looks after GAMVerse for a new one.";
const OPEN_LINK = "token_hash = $1 AND used_at IS NULL AND revoked_at IS NULL AND expires_at > now()";

export async function createPasswordResetLink(actorValue: unknown, usernameValue: unknown) {
  if (!database) return { error: "Password reset links require the PostgreSQL database." };
  const actor = normalizeAccountUsername(actorValue);
  const username = normalizeAccountUsername(usernameValue);
  if (!actor || !username) return { error: "Account not found." };
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + RESET_LINK_LIFETIME_MS);
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const target = await client.query("SELECT 1 FROM app_users WHERE username = $1", [username]);
    if (!target.rowCount) { await client.query("ROLLBACK"); return { error: "Account not found." }; }
    await client.query("UPDATE app_password_resets SET revoked_at = now() WHERE username = $1 AND used_at IS NULL AND revoked_at IS NULL", [username]);
    await client.query("INSERT INTO app_password_resets(username, token_hash, created_by, expires_at) VALUES ($1, $2, $3, $4)", [username, tokenHash(token), actor, expiresAt]);
    await recordAuditEvent(client, { actorUsername: actor, action: "password_reset.issued", targetType: "account", targetId: username });
    await client.query("DELETE FROM app_password_recovery_requests WHERE username = $1", [username]);
    await client.query("COMMIT");
    return { token, expiresAt: expiresAt.toISOString() };
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

/** Whose link it is, while it works. The page asks when it opens, so that nobody types a password for a dead link. */
export async function readPasswordResetLink(tokenValue: unknown): Promise<{ username: string } | null> {
  if (!database || !isLinkToken(tokenValue)) return null;
  const { rows } = await database.query<{ username: string }>(`SELECT username FROM app_password_resets WHERE ${OPEN_LINK}`, [tokenHash(tokenValue)]);
  return rows[0] ? { username: rows[0].username } : null;
}

export async function completePasswordReset(tokenValue: unknown, newPassword: unknown) {
  if (!validPassword(newPassword)) return { error: "New password must be between 8 and 128 characters." };
  // Before the hash, which costs time: a made-up link must not keep the server busy.
  if (!database || !await readPasswordResetLink(tokenValue)) return { error: RESET_LINK_ENDED };
  const { salt, passwordHash } = await newPasswordHash(newPassword);
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const reset = await client.query<{ username: string }>(`SELECT username FROM app_password_resets WHERE ${OPEN_LINK} FOR UPDATE`, [tokenHash(tokenValue as string)]);
    if (!reset.rows[0]) { await client.query("ROLLBACK"); return { error: RESET_LINK_ENDED }; }
    const username = reset.rows[0].username;
    await client.query("UPDATE app_users SET password_salt = $2, password_hash = $3 WHERE username = $1", [username, salt, passwordHash]);
    await client.query("UPDATE app_password_resets SET used_at = now() WHERE token_hash = $1", [tokenHash(tokenValue as string)]);
    await client.query("UPDATE app_password_resets SET revoked_at = now() WHERE username = $1 AND used_at IS NULL AND revoked_at IS NULL", [username]);
    await client.query("UPDATE app_sessions SET revoked_at = now() WHERE username = $1 AND revoked_at IS NULL", [username]);
    await client.query("COMMIT");
    signInsEnded(username);
    return { username };
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
