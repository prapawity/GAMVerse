import { normalizeAccountUsername } from "./accountUsername.js";

export const CHAT_MAX_TEXT_CHARS = 2_000;
export const CHAT_MAX_USERNAME_CHARS = 64;
export const CHAT_MIN_INTERVAL_MS = 500;
export const CHAT_BURST_CAP = 5;
export const CHAT_BURST_WINDOW_MS = 5_000;
export const CHAT_PAGE_SIZE = 50;
/** Unread messages are counted up to this many per conversation; the interface then shows "99+". */
export const CHAT_UNREAD_CAP = 100;
export const CHAT_BUBBLE_MS = 5_000;
export type ChatScope = "nearby" | "office" | "dm";
export const CHAT_OFFICE_THREAD = "office";
const CHAT_DM_THREAD_PREFIX = "dm:";
/** Largest message id PostgreSQL can hold (bigint). */
const CHAT_MAX_MESSAGE_ID = 9_223_372_036_854_775_807n;
export type ChatSend = {
  scope: ChatScope;
  text: string;
  targetUsername?: string;
};
export type ChatMessage = {
  id: string;
  officeId: string;
  scope: ChatScope;
  senderUsername: string;
  recipientUsername?: string;
  text: string;
  createdAt: string;
};

export function normalizeChatText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim();
}
export function isValidGatherUsername(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= CHAT_MAX_USERNAME_CHARS &&
    value === value.trim()
  );
}
export function isValidChatSend(value: unknown): value is ChatSend {
  if (typeof value !== "object" || value === null) return false;
  const p = value as Partial<ChatSend>;
  if (p.scope !== "nearby" && p.scope !== "office" && p.scope !== "dm")
    return false;
  if (
    typeof p.text !== "string" ||
    p.text.length > CHAT_MAX_TEXT_CHARS ||
    normalizeChatText(p.text).length === 0
  )
    return false;
  return p.scope !== "dm" || isValidGatherUsername(p.targetUsername);
}

/** A stored conversation of one person: the office, or a direct one with somebody. */
export type ChatThreadSummary = {
  thread: string;
  /** The other person of a direct conversation, and the name they chose. */
  username?: string;
  displayName?: string;
  lastMessage?: Pick<ChatMessage, "id" | "senderUsername" | "text" | "createdAt">;
  unread: number;
};
export type ChatReadUpdate = { thread: string; lastReadId: string };

export function dmThread(username: string): string { return `${CHAT_DM_THREAD_PREFIX}${username}`; }
/** The other person of a direct conversation, or null for every other conversation. */
export function dmThreadUsername(thread: string): string | null {
  return thread.startsWith(CHAT_DM_THREAD_PREFIX) ? thread.slice(CHAT_DM_THREAD_PREFIX.length) : null;
}
export function isValidChatMessageId(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= CHAT_MAX_MESSAGE_ID;
}
export function isValidChatReadUpdate(value: unknown): value is ChatReadUpdate {
  if (typeof value !== "object" || value === null) return false;
  const { thread, lastReadId } = value as Partial<ChatReadUpdate>;
  if (typeof thread !== "string" || !isValidChatMessageId(lastReadId)) return false;
  const username = dmThreadUsername(thread);
  return thread === CHAT_OFFICE_THREAD || username !== null && normalizeAccountUsername(username) === username;
}
