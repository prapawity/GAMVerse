import type { ChatThreadSummary } from "@gammyverse/shared";
import type { ChatEntry, ChatMessage as FrameMessage, Chats, ChatTalk, Person } from "../frame";
import type { SentMessage } from "../social/chatDrafts";
import type { ChatMessage } from "../social/chatTypes";
import { chatThreadLabel, chatThreads } from "../social/chatPresentation";
import { chatThreadKey } from "../social/socialState";
import type { OfficeChat } from "../social/useOfficeChat";

export interface ChatsSource extends Pick<OfficeChat, "messages" | "opened" | "summaries" | "unread" | "history" | "begun" | "waiting"> {
  readonly me: string; readonly people: readonly Person[]; readonly openId: string | null; readonly online: boolean;
  /** The conversation was opened with this many new messages; they stand below the line "New". */ readonly newWhenOpened: number;
}
const DM = "dm:";
export const chatIdOf = (username: string): string => `${DM}${username}`;
export const personOfChat = (chat: string): string | null => chat.startsWith(DM) ? chat.slice(DM.length) : null;
const kindOf = (chat: string): ChatEntry["kind"] => chat === "nearby" ? "near" : chat === "office" ? "office" : "person";

export function chatsOf({ messages, opened, summaries, unread, history, begun, waiting, me, people, openId, online, newWhenOpened }: ChatsSource): Chats {
  const known = new Map(people.map((person) => [person.id, person]));
  const about = (chat: string) => {
    const username = personOfChat(chat), person = username === null ? undefined : known.get(username);
    return { id: chat, kind: kindOf(chat), name: person && person.name !== person.id ? person.name : username === null ? "" : chatThreadLabel(chat, summaries), picture: person?.picture ?? null, ...(person ? { state: person.state } : {}) };
  };
  const list = chatThreads(messages, me, opened, summaries).map((chat): ChatEntry => {
    const last = newest(messages.filter((message) => chatThreadKey(message, me) === chat).at(-1), summaries.find((one) => one.thread === chat));
    return { ...about(chat), ...(last ? { last: last.text, lastMs: Date.parse(last.createdAt) } : {}), unread: unread[chat] ?? 0 };
  });
  // Who wrote last stands on top, whoever it is; a conversation without a word keeps its place below.
  const byTime = [...list].sort((a, b) => (b.lastMs ?? 0) - (a.lastMs ?? 0));
  return { list: { state: "ready", items: byTime }, talk: openId === null ? null : talk(), unread: Object.values(unread).reduce((sum, count) => sum + count, 0), mayAttach: false };

  function talk(): ChatTalk {
    const chat = openId!, mine = messages.filter((message) => chatThreadKey(message, me) === chat), others = mine.filter((message) => message.senderUsername !== me), fresh = new Set(others.slice(Math.max(0, others.length - newWhenOpened)).map((message) => message.id));
    const items = [...mine.map((message): FrameMessage => {
      const own = message.senderUsername === me, person = known.get(message.senderUsername);
      return { id: message.id, mine: own, name: own ? "" : person?.name ?? message.senderUsername, picture: person?.picture ?? null, atMs: Date.parse(message.createdAt), text: message.text, ...(own ? { way: "sent" } as const : newWhenOpened > 0 && fresh.has(message.id) ? { isNew: true } : {}) };
    }), ...waiting.filter((message) => message.thread === chat).map(onItsWay)];
    const state = chat === "nearby" ? "ready" : history[chat] ?? "loading";
    return { ...about(chat), messages: items.length > 0 || state === "ready" ? { state: "ready", items } : { state: !online ? "offline" : state }, hasEarlier: chat !== "nearby" && mine.length > 0 && !begun.has(chat) };
  }
}
const onItsWay = ({ id, atMs, text, problem }: SentMessage): FrameMessage => ({ id, mine: true, name: "", picture: null, atMs, text, way: problem === null ? "sending" : "failed" });

function newest(live: ChatMessage | undefined, summary: ChatThreadSummary | undefined): Pick<ChatMessage, "text" | "createdAt"> | null {
  const stored = summary?.lastMessage;
  if (!live || !stored) return live ?? stored ?? null;
  return live.createdAt >= stored.createdAt ? live : stored;
}
