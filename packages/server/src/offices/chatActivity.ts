import type { Pool } from "pg";
import { database } from "../infra/db.js";
import { ChatHistoryAuthorizationError } from "./chatRepository.js";
import { getOfficeRole } from "./repository.js";

export const CHAT_ACTIVITY_MAX_ITEMS = 500;
const CHAT_ACTIVITY_WINDOW_MS = 24 * 60 * 60 * 1000;
export type ChatActivityMessage = {
  id: string; officeId: string; scope: "office" | "dm";
  senderUsername: string; recipientUsername?: string; createdAt: string;
};
type ActivityRow = {
  id: string; office_id: string; scope: "office" | "dm";
  sender_username: string; recipient_username: string | null; created_at: Date;
};

/** A member's notification history contains message metadata, with direct messages limited to that member's audience. */
export async function listChatActivity(username: string, officeId: string, store: Pick<Pool, "query"> | null = database,
  role: (username: string, officeId: string) => Promise<string | null> = getOfficeRole, nowMs = Date.now()): Promise<ChatActivityMessage[]> {
  if (!await role(username, officeId)) throw new ChatHistoryAuthorizationError("Office access denied.");
  if (!store) throw new Error("Chat activity requires PostgreSQL.");
  const cutoffMs = nowMs - CHAT_ACTIVITY_WINDOW_MS;
  const result = await store.query<ActivityRow>(
    `SELECT id::text, office_id, scope, sender_username, recipient_username, created_at
     FROM app_office_chat_messages
     WHERE office_id = $1 AND created_at >= $3 AND created_at <= $4
       AND (scope = 'office' OR (scope = 'dm' AND (sender_username = $2 OR recipient_username = $2)))
     ORDER BY created_at DESC, app_office_chat_messages.id DESC LIMIT $5`,
    [officeId, username, new Date(cutoffMs), new Date(nowMs), CHAT_ACTIVITY_MAX_ITEMS]);
  return result.rows.filter(row => {
    const atMs = row.created_at instanceof Date ? row.created_at.getTime() : NaN;
    return row.office_id === officeId && /^[1-9]\d{0,19}$/.test(String(row.id))
      && Number.isFinite(atMs) && atMs >= cutoffMs && atMs <= nowMs
      && (row.scope === "office" && row.recipient_username === null
        || row.scope === "dm" && (row.sender_username === username || row.recipient_username === username));
  }).sort((a, b) => b.created_at.getTime() - a.created_at.getTime() || (BigInt(a.id) === BigInt(b.id) ? 0 : BigInt(a.id) > BigInt(b.id) ? -1 : 1))
    .slice(0, CHAT_ACTIVITY_MAX_ITEMS).map(row => ({
      id: String(row.id), officeId: row.office_id, scope: row.scope, senderUsername: row.sender_username,
      ...(row.scope === "dm" && row.recipient_username ? { recipientUsername: row.recipient_username } : {}),
      createdAt: row.created_at.toISOString(),
    }));
}
