import { ENTRY_REFUSAL, type EntryRefusal } from "@gammyverse/shared";
import { database } from "../infra/db.js";
import { tokenHash } from "../infra/tokenHash.js";

/** The one sentence about a paused account, for every way to sign in. */
export const ACCOUNT_PAUSED_LABEL = "This account is paused. Ask the person who looks after GAMVerse.";

/**
 * Why a session of this person no longer works, when there is something to say beyond "sign in again". Only the holder
 * of the session token gets an answer, so it tells a stranger nothing about any account.
 */
export async function endedSessionReason(token: unknown): Promise<EntryRefusal | null> {
  if (!database || typeof token !== "string" || !token) return null;
  const { rows } = await database.query("SELECT 1 FROM app_sessions sessions JOIN app_users users USING (username) WHERE sessions.token_hash = $1 AND users.suspended_at IS NOT NULL", [tokenHash(token)]);
  return rows.length > 0 ? ENTRY_REFUSAL.paused : null;
}
