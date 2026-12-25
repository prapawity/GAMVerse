import { chatThreadKey } from "./socialState";
import type { ChatMessage } from "./chatTypes";

/** Unsent words are kept for this many conversations; the ones not touched for the longest time go first. */
const MAX_DRAFTS = 50;

export const CHAT_DRAFT_WORDS = {
  notSent: {
    tooFast: "Not sent yet: too many messages in a short time. Your message is back in the box. Wait a moment, then send it again.",
    readerGone: "Not sent: this person is not in the office any more. Your message is back in the box.",
    failed: "Not sent yet. Your message is back in the box. Try again.",
  } as Record<string, string>,
  notSentElsewhere: (reader: string) => `Not sent yet. Your message to ${reader} is back in the box of that conversation.`,
  tooLong: (letters: number) => `Too long by ${letters.toLocaleString("en")} ${letters === 1 ? "letter" : "letters"}. Send it in two parts.`,
  lineBroke: "The connection broke while sending. Your message is back in the box. Look above first: it may have arrived.",
  sendTo: { nearby: "Send to people nearby", office: "Send to the whole office" } as Record<string, string>,
  sendToPerson: (name: string) => `Send to ${name}`,
};

export type ChatDrafts = Record<string, string>;
export type UnsentMessage = { thread: string; text: string };
type Place = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const browserPlace = (): Place | null => { try { return window.localStorage; } catch { return null; } };

export function withDraft(drafts: ChatDrafts, thread: string, text: string): ChatDrafts {
  const { [thread]: _before, ...others } = drafts;
  void _before;
  return text ? Object.fromEntries([...Object.entries(others), [thread, text]].slice(-MAX_DRAFTS)) : others;
}

/** A message that did not go out comes back into its own conversation, before anything typed since. */
export function returnToDraft(drafts: ChatDrafts, { thread, text }: UnsentMessage): ChatDrafts {
  const typed = drafts[thread];
  return withDraft(drafts, thread, typed ? `${text}\n${typed}` : text);
}

/** The unsent words of one person in one office, one text for each conversation. They stay in this browser, also after a reload. */
export function storedDrafts(officeId: string, username: string, place: Place | null = browserPlace()) {
  const key = `gammyverse.chat-drafts.${officeId}.${username}`;
  const read = (): ChatDrafts => {
    try {
      const value = JSON.parse(place?.getItem(key) ?? "{}") as unknown;
      return typeof value === "object" && value !== null && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1] !== "")) : {};
    } catch { return {}; }
  };
  return {
    read,
    /** Only this conversation is written, so that a second window of the same person keeps its own words. */
    write(thread: string, text: string) {
      try {
        const next = withDraft(read(), thread, text);
        if (Object.keys(next).length) place?.setItem(key, JSON.stringify(next)); else place?.removeItem(key);
      } catch { /* No room or private browsing: the words still stand in the box. */ }
    },
  };
}

/** What the person reads when a message did not go out. */
export function refusalText(answer: unknown, unsent: UnsentMessage | null, openThread: string, readerName: string): string {
  const reason = typeof answer === "object" && answer !== null && "reason" in answer ? String(answer.reason) : "failed";
  if (unsent && unsent.thread !== openThread) return CHAT_DRAFT_WORDS.notSentElsewhere(readerName);
  return CHAT_DRAFT_WORDS.notSent[reason] ?? CHAT_DRAFT_WORDS.notSent.failed!;
}

/** Messages on their way: sent, but not yet seen coming back from the office. */
export class ChatOutbox {
  private waiting: UnsentMessage[] = [];

  sent(message: UnsentMessage) { this.waiting.push(message); }

  arrived(message: ChatMessage, username: string) {
    if (message.senderUsername === username) this.take(chatThreadKey(message, username), message.text);
  }

  /** What the office refused. An older server does not say which message it was; then it was the first one on its way. */
  refused(answer: unknown): UnsentMessage | null {
    const { scope, text, targetUsername } = (typeof answer === "object" && answer !== null ? answer : {}) as Record<string, unknown>;
    if (typeof text === "string" && typeof scope === "string") return this.take(scope === "dm" ? `dm:${String(targetUsername)}` : scope, text);
    return this.waiting.shift() ?? null;
  }

  /** The line is gone: nobody knows whether these arrived. */
  lost(): UnsentMessage[] { return this.waiting.splice(0); }

  private take(thread: string, text: string): UnsentMessage | null {
    const at = this.waiting.findIndex((message) => message.thread === thread && message.text.trim() === text.trim());
    return at < 0 ? null : this.waiting.splice(at, 1)[0]!;
  }
}
