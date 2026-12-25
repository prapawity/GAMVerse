import type { Pool } from "pg";
import { CHAT_OFFICE_THREAD, CHAT_UNREAD_CAP, dmThread, dmThreadUsername, isValidChatReadUpdate, type ChatThreadSummary } from "@gammyverse/shared";
import { database } from "../infra/db.js";
import { getOfficeRole } from "./repository.js";
import { ChatHistoryAuthorizationError } from "./chatRepository.js";

type Store = Pick<Pool, "query">;
type RoleReader = (username: string, officeId: string) => Promise<string | null>;
type LatestRow = { id: string | null; sender_username: string; body: string; created_at: Date; unread: number };
const STORAGE_REQUIRED = "Chat requires PostgreSQL.";
const ACCESS_DENIED = "Office access denied.";
export class ChatReadInvalidError extends Error {}

const lastMessage = (row: LatestRow) => ({ id: row.id!, senderUsername: row.sender_username, text: row.body, createdAt: row.created_at.toISOString() });

/** Everything written before a person joined counts as read. The starting point is stored once, so it is searched once. */
async function startOfficeReading(store: Store, username: string, officeId: string) {
  await store.query(
    `INSERT INTO app_office_chat_reads(office_id, username, thread, last_read_id)
     SELECT $1::uuid, $2::varchar, '${CHAT_OFFICE_THREAD}', COALESCE((SELECT id FROM app_office_chat_messages WHERE office_id = $1 AND scope = 'office' AND created_at <= COALESCE(
       (SELECT joined_at FROM app_office_memberships WHERE office_id = $1 AND username = $2), (SELECT created_at FROM app_offices WHERE id = $1)) ORDER BY id DESC LIMIT 1), 0)
     WHERE NOT EXISTS (SELECT 1 FROM app_office_chat_reads WHERE office_id = $1 AND username = $2 AND thread = '${CHAT_OFFICE_THREAD}')
     ON CONFLICT DO NOTHING`, [officeId, username]);
}

/** The person's conversations with their unread messages, also those written while the person was away. */
export async function listChatThreads(username: string, officeId: string, store: Store | null = database, role: RoleReader = getOfficeRole): Promise<ChatThreadSummary[]> {
  if (!store) throw new Error(STORAGE_REQUIRED);
  if (!(await role(username, officeId))) throw new ChatHistoryAuthorizationError(ACCESS_DENIED);
  await startOfficeReading(store, username, officeId);
  const office = await store.query<LatestRow>(
    `SELECT latest.id::text, latest.sender_username, latest.body, latest.created_at,
       (SELECT count(*) FROM (SELECT 1 FROM app_office_chat_messages messages WHERE messages.office_id = $1 AND messages.scope = 'office'
          AND messages.id > reads.last_read_id AND messages.sender_username <> $2 LIMIT ${CHAT_UNREAD_CAP}) unread)::integer AS unread
     FROM app_office_chat_reads reads LEFT JOIN LATERAL (
       SELECT id, sender_username, body, created_at FROM app_office_chat_messages WHERE office_id = $1 AND scope = 'office' ORDER BY id DESC LIMIT 1) latest ON true
     WHERE reads.office_id = $1 AND reads.username = $2 AND reads.thread = '${CHAT_OFFICE_THREAD}'`, [officeId, username]);
  // Asks the index once per colleague, so the length of the history does not matter.
  const direct = await store.query<LatestRow & { username: string; nickname: string | null }>(
    `SELECT people.username, users.nickname, latest.id::text, latest.sender_username, latest.body, latest.created_at,
       (SELECT count(*) FROM (SELECT 1 FROM app_office_chat_messages messages WHERE messages.office_id = $1 AND messages.sender_username = people.username
          AND messages.recipient_username = $2 AND messages.id > COALESCE(reads.last_read_id, 0) LIMIT ${CHAT_UNREAD_CAP}) unread)::integer AS unread
     FROM (SELECT username::text FROM app_office_memberships WHERE office_id = $1 UNION SELECT owner_username::text FROM app_offices WHERE id = $1) people
     JOIN app_users users ON users.username = people.username
     LEFT JOIN app_office_chat_reads reads ON reads.office_id = $1 AND reads.username = $2 AND reads.thread = 'dm:' || people.username
     CROSS JOIN LATERAL (SELECT * FROM (
       (SELECT id, sender_username, body, created_at FROM app_office_chat_messages WHERE office_id = $1 AND sender_username = $2 AND recipient_username = people.username ORDER BY id DESC LIMIT 1)
       UNION ALL
       (SELECT id, sender_username, body, created_at FROM app_office_chat_messages WHERE office_id = $1 AND sender_username = people.username AND recipient_username = $2 ORDER BY id DESC LIMIT 1)
     ) both_ways ORDER BY id DESC LIMIT 1) latest
     WHERE people.username <> $2 ORDER BY latest.id DESC`, [officeId, username]);
  const officeRow = office.rows[0];
  return [
    { thread: CHAT_OFFICE_THREAD, unread: officeRow?.unread ?? 0, ...(officeRow?.id ? { lastMessage: lastMessage(officeRow) } : {}) },
    ...direct.rows.map((row) => ({ thread: dmThread(row.username), username: row.username, displayName: row.nickname ?? row.username, lastMessage: lastMessage(row), unread: row.unread })),
  ];
}

/** Remembers how far the person has read. It only moves forward, and never past the newest message. */
export async function markChatRead(username: string, officeId: string, update: unknown, store: Store | null = database, role: RoleReader = getOfficeRole) {
  if (!store) throw new Error(STORAGE_REQUIRED);
  if (!isValidChatReadUpdate(update)) throw new ChatReadInvalidError("Invalid chat read update.");
  if (!(await role(username, officeId))) throw new ChatHistoryAuthorizationError(ACCESS_DENIED);
  const other = dmThreadUsername(update.thread);
  if (other !== null && !(await role(other, officeId))) throw new ChatHistoryAuthorizationError("Recipient is not an office member.");
  await store.query(
    `INSERT INTO app_office_chat_reads(office_id, username, thread, last_read_id)
     VALUES ($1, $2, $3, LEAST($4::bigint, COALESCE((SELECT max(id) FROM app_office_chat_messages WHERE office_id = $1), 0)))
     ON CONFLICT (office_id, username, thread) DO UPDATE SET last_read_id = GREATEST(app_office_chat_reads.last_read_id, EXCLUDED.last_read_id), updated_at = now()`,
    [officeId, username, update.thread, update.lastReadId]);
}
