import { CHAT_OFFICE_THREAD, CHAT_UNREAD_CAP, dmThreadUsername, isValidChatMessageId, type ChatReadUpdate, type ChatThreadSummary } from "@gammyverse/shared";
import type { ChatMessage } from "./chatTypes";
import { chatThreadKey } from "./socialState";

export type UnreadCounts = Record<string, number>;
const isStored = (thread: string) => thread === CHAT_OFFICE_THREAD || dmThreadUsername(thread) !== null;
const idOf = (value: string | undefined) => (isValidChatMessageId(value) ? BigInt(value) : 0n);

/** One more message from somebody else in a conversation the person is not looking at. */
export function addUnread(counts: UnreadCounts, thread: string): UnreadCounts {
  return { ...counts, [thread]: Math.min(CHAT_UNREAD_CAP, (counts[thread] ?? 0) + 1) };
}
export function clearUnread(counts: UnreadCounts, thread: string): UnreadCounts {
  return counts[thread] ? { ...counts, [thread]: 0 } : counts;
}

/**
 * The server's counts, plus messages that arrived while its answer was on the way. Nearby messages are not stored, so
 * their count stays. `reading` is the conversation on the screen, if any.
 */
export function mergeUnread(counts: UnreadCounts, summaries: readonly ChatThreadSummary[], messages: readonly ChatMessage[], username: string, reading: string | null): UnreadCounts {
  const known = new Map(summaries.map((summary) => [summary.thread, summary]));
  const next: UnreadCounts = Object.fromEntries([...Object.entries(counts).filter(([thread]) => !isStored(thread)), ...summaries.map((summary) => [summary.thread, summary.unread] as const)]);
  for (const message of messages) {
    const thread = chatThreadKey(message, username);
    if (message.senderUsername !== username && isStored(thread) && idOf(message.id) > idOf(known.get(thread)?.lastMessage?.id)) next[thread] = Math.min(CHAT_UNREAD_CAP, (next[thread] ?? 0) + 1);
  }
  return reading ? clearUnread(next, reading) : next;
}

/** What to tell the server when the person looks at this conversation, or null when it knows already. */
export function readUpdate(thread: string, messages: readonly ChatMessage[], username: string, sent: ReadonlyMap<string, string>): ChatReadUpdate | null {
  if (!isStored(thread)) return null;
  const newest = messages.filter((message) => chatThreadKey(message, username) === thread && isValidChatMessageId(message.id))
    .reduce<string | undefined>((latest, message) => idOf(message.id) > idOf(latest) ? message.id : latest, undefined);
  return newest && idOf(newest) > idOf(sent.get(thread)) ? { thread, lastReadId: newest } : null;
}
