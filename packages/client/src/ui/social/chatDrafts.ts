import { chatThreadKey } from "./socialState";
import type { ChatMessage } from "./chatTypes";

/** Unsent words are kept for this many conversations; the ones not touched for the longest time go first. */
const MAX_DRAFTS = 50;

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

/** Why a message did not go out, as the office says it; "lineBroke" when nobody knows whether it arrived. */
export type SendProblem = "tooFast" | "readerGone" | "failed" | "lineBroke";
export type SentMessage = UnsentMessage & { readonly id: string; readonly atMs: number; readonly problem: SendProblem | null };

/** My messages that have not come back from the office: on their way, or refused. A refused one stays in its conversation until it is sent again. */
export class SentMessages {
  private list: readonly SentMessage[] = [];
  private count = 0;

  get waiting(): readonly SentMessage[] { return this.list; }

  sent({ thread, text }: UnsentMessage, atMs: number): void { this.list = [...this.list, { id: `mine-${++this.count}`, thread, text, atMs, problem: null }]; }

  arrived(message: ChatMessage, username: string): void {
    if (message.senderUsername !== username) return;
    const found = this.find(chatThreadKey(message, username), message.text);
    // After a broken line the message can turn out to have arrived.
    if (found) this.list = this.list.filter((one) => one !== found);
  }

  /** What the office refused. An older server does not say which message it was; then it was the first one on its way. */
  refused(answer: unknown): SentMessage | null {
    const { scope, text, targetUsername, reason } = (typeof answer === "object" && answer !== null ? answer : {}) as Record<string, unknown>;
    const named = typeof text === "string" && typeof scope === "string";
    const found = named ? this.find(scope === "dm" ? `dm:${String(targetUsername)}` : scope, text) : this.list.find((one) => one.problem === null);
    if (!found) return null;
    const refused = { ...found, problem: reason === "tooFast" || reason === "readerGone" ? reason : "failed" } as const;
    this.list = this.list.map((one) => one === found ? refused : one);
    return refused;
  }

  /** The line is gone: nobody knows whether these arrived. */
  lost(): readonly SentMessage[] {
    const lost = this.list.filter((one) => one.problem === null);
    this.list = this.list.map((one) => one.problem === null ? { ...one, problem: "lineBroke" } : one);
    return lost;
  }

  /** Takes it out, to send it again or to keep its words elsewhere. */
  take(id: string): SentMessage | null {
    const found = this.list.find((one) => one.id === id) ?? null;
    if (found) this.list = this.list.filter((one) => one !== found);
    return found;
  }

  private find(thread: string, text: string): SentMessage | undefined {
    const same = this.list.filter((one) => one.thread === thread && one.text.trim() === text.trim());
    return same.find((one) => one.problem === null) ?? same[0];
  }
}
