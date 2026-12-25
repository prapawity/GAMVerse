import { CHAT_PAGE_SIZE, type ChatMessage } from "@gammyverse/shared";
import type { Pool } from "pg";
import { database } from "../infra/db.js";
import { getOfficeRole } from "./repository.js";
export type ChatRow = {
  id: string;
  office_id: string;
  scope: "office" | "dm";
  sender_username: string;
  recipient_username: string | null;
  body: string;
  created_at: Date;
};
export class ChatHistoryAuthorizationError extends Error {}
function messageFromRow(row: ChatRow): ChatMessage {
  return {
    id: String(row.id),
    officeId: row.office_id,
    scope: row.scope,
    senderUsername: row.sender_username,
    ...(row.recipient_username
      ? { recipientUsername: row.recipient_username }
      : {}),
    text: row.body,
    createdAt: row.created_at.toISOString(),
  };
}
/** Nothing is ever deleted here: one busy conversation must not cost others their messages. */
export async function persistChatMessage(
  message: ChatMessage,
  store: Pick<Pool, "query"> | null = database,
) {
  if (!store) throw new Error("Chat requires PostgreSQL.");
  const result = await store.query<{ id: string; created_at: Date }>(
    "INSERT INTO app_office_chat_messages(office_id,scope,sender_username,recipient_username,body) VALUES($1,$2,$3,$4,$5) RETURNING id, created_at",
    [
      message.officeId,
      message.scope,
      message.senderUsername,
      message.recipientUsername ?? null,
      message.text,
    ],
  );
  const row = result.rows[0]!;
  return { id: String(row.id), createdAt: row.created_at.toISOString() };
}

/**
 * One page, newest first. Each part reads along an index and stops after a page, so the length of the history does not
 * matter. A direct conversation has two directions, and each one has its own place in the index.
 */
const OFFICE_PAGE_SQL = `SELECT * FROM app_office_chat_messages WHERE office_id=$1 AND scope='office' AND id<COALESCE($2::bigint,9223372036854775807) ORDER BY id DESC LIMIT $3`;
const directionSql = (sender: string, recipient: string) =>
  `(SELECT * FROM app_office_chat_messages WHERE office_id=$1 AND scope='dm' AND sender_username=${sender} AND recipient_username=${recipient} AND id<COALESCE($4::bigint,9223372036854775807) ORDER BY id DESC LIMIT $5)`;
const DIRECT_PAGE_SQL = `SELECT * FROM (${directionSql("$2", "$3")} UNION ${directionSql("$3", "$2")}) conversation ORDER BY id DESC LIMIT $5`;

export async function chatHistory(
  username: string,
  officeId: string,
  scope: unknown,
  target: unknown,
  before: unknown,
  store: Pick<Pool, "query"> | null = database,
  role: (
    user: string,
    office: string,
  ) => Promise<string | null> = getOfficeRole,
) {
  if (!store) throw new Error("Chat history requires PostgreSQL.");
  const conversationScope = await authorizeHistory(
    username,
    officeId,
    scope,
    target,
    before,
    role,
  );
  if (
    !(await validConversationCursor(
      store,
      username,
      officeId,
      conversationScope,
      target,
      before,
    ))
  )
    return [];
  const result = conversationScope === "office"
    ? await store.query<ChatRow>(OFFICE_PAGE_SQL, [officeId, before ?? null, CHAT_PAGE_SIZE])
    : await store.query<ChatRow>(DIRECT_PAGE_SQL, [officeId, username, target, before ?? null, CHAT_PAGE_SIZE]);
  return result.rows
    .filter((row) =>
      chatRowInConversation(row, username, officeId, conversationScope, target),
    )
    .slice(0, CHAT_PAGE_SIZE)
    .map(messageFromRow)
    .reverse();
}
function chatRowInConversation(
  row: ChatRow,
  username: string,
  officeId: string,
  scope: string,
  target: unknown,
) {
  if (row.office_id !== officeId || row.scope !== scope) return false;
  if (scope === "office") return true;
  return (
    (row.sender_username === username && row.recipient_username === target) ||
    (row.sender_username === target && row.recipient_username === username)
  );
}

async function authorizeHistory(
  username: string,
  officeId: string,
  scope: unknown,
  target: unknown,
  before: unknown,
  role: (user: string, office: string) => Promise<string | null>,
) {
  if (!(await role(username, officeId)))
    throw new ChatHistoryAuthorizationError("Office access denied.");
  if (scope !== "office" && scope !== "dm")
    throw new ChatHistoryAuthorizationError("Invalid chat scope.");
  if (
    scope === "dm" &&
    (typeof target !== "string" || !(await role(target, officeId)))
  )
    throw new ChatHistoryAuthorizationError(
      "Recipient is not an office member.",
    );
  if (
    before !== undefined &&
    (typeof before !== "string" || !/^\d+$/.test(before))
  )
    throw new ChatHistoryAuthorizationError("Invalid chat cursor.");
  return scope;
}

async function validConversationCursor(
  store: Pick<Pool, "query">,
  username: string,
  officeId: string,
  scope: string,
  target: unknown,
  before: unknown,
) {
  if (before === undefined) return true;
  const cursor = await store.query<ChatRow>(
    "SELECT * FROM app_office_chat_messages WHERE office_id=$1 AND id=$2::bigint",
    [officeId, before],
  );
  return cursor.rows.some(
    (row) =>
      chatRowInConversation(row, username, officeId, scope, target) &&
      String(row.id) === before,
  );
}
