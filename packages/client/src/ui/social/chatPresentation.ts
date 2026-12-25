import { CHAT_UNREAD_CAP, isValidChatMessageId, type ChatThreadSummary } from "@gammyverse/shared";
import { chatThreadKey, type ChatThreadMessage } from "./socialState";

const DM_THREAD_PREFIX = "dm:";
type IdentifiedMessage = ChatThreadMessage & { id?: string };
const IME_CONFIRM_KEY_CODE = 229;

/** Nearby, the office, then direct conversations: just opened ones without a message first, then the newest message first. */
export function chatThreads(
  messages: readonly IdentifiedMessage[],
  username: string,
  openedThreads: readonly string[],
  summaries: readonly ChatThreadSummary[] = [],
): string[] {
  const newest = new Map<string, bigint | null>();
  const note = (thread: string, id: string | undefined) => {
    if (!thread.startsWith(DM_THREAD_PREFIX)) return;
    const value = isValidChatMessageId(id) ? BigInt(id) : null, known = newest.get(thread);
    if (known === undefined || value !== null && (known === null || value > known)) newest.set(thread, value);
  };
  for (const thread of openedThreads) note(thread, undefined);
  for (const message of messages) note(chatThreadKey(message, username), message.id);
  for (const summary of summaries) note(summary.thread, summary.lastMessage?.id);
  const later = (a: bigint | null, b: bigint | null) => a === b ? 0 : a === null ? -1 : b === null ? 1 : a > b ? -1 : 1;
  return ["nearby", "office", ...[...newest].sort((a, b) => later(a[1], b[1])).map(([thread]) => thread)];
}

/** A message as the office takes it. */
export const chatPayload = (thread: string, text: string) => thread.startsWith(DM_THREAD_PREFIX) ? { scope: "dm", text, targetUsername: thread.slice(DM_THREAD_PREFIX.length) } : { scope: thread, text };

export function chatThreadLabel(thread: string, summaries: readonly ChatThreadSummary[] = []): string {
  if (thread === "nearby") return "Nearby";
  if (thread === "office") return "Office";
  return summaries.find((summary) => summary.thread === thread)?.displayName ?? thread.slice(DM_THREAD_PREFIX.length);
}

/** The server counts up to CHAT_UNREAD_CAP, so a full count means "at least". */
export function unreadLabel(count: number): string {
  return count >= CHAT_UNREAD_CAP ? `${CHAT_UNREAD_CAP - 1}+` : String(count);
}

export function shouldSendChatOnEnter(
  key: string,
  shiftKey: boolean,
  isComposing: boolean,
  keyCode: number,
): boolean {
  return key === "Enter" && !shiftKey && !isComposing && keyCode !== IME_CONFIRM_KEY_CODE;
}
