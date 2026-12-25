import assert from "node:assert/strict";
import test from "node:test";
import type { ChatMessage } from "../social/chatTypes";
import { chatIdOf, chatsOf, personOfChat, type ChatsSource } from "./chats";
import { NOW } from "./testOffice";

const message = (id: string, senderUsername: string, minute: number, part: object = {}) => ({ id, senderUsername, senderDisplayName: senderUsername, scope: "office", text: id, createdAt: new Date(NOW + minute * 60_000).toISOString(), ...part }) as unknown as ChatMessage;
const chats = (part: Partial<ChatsSource>) => chatsOf({ messages: [], opened: [], summaries: [], unread: {}, history: {}, begun: new Set(), waiting: [], me: "me", people: [], openId: null, online: true, newWhenOpened: 0, ...part } as ChatsSource);

test("a conversation with a person has their name in its id", () => {
  assert.equal(personOfChat(chatIdOf("ann")), "ann");
  assert.equal(personOfChat("office"), null);
});

test("the number on the rail is the sum of all that is new", () => assert.equal(chats({ unread: { office: 2, "dm:ann": 3 } }).unread, 5));

test("only messages of others that came before I opened it are new", () => {
  const talk = chats({ messages: [message("a", "ann", 0), message("b", "ann", 1), message("c", "me", 2)], openId: "office", history: { office: "ready" }, newWhenOpened: 1 }).talk!;
  assert.deepEqual(talk.messages.state === "ready" && talk.messages.items.map((one) => [one.id, one.isNew ?? false, one.way]), [["a", false, undefined], ["b", true, undefined], ["c", false, "sent"]]);
});

test("a message on its way and one that did not go are both in sight", () => {
  const waiting = (id: string, problem: string | null) => ({ id, thread: "office", atMs: NOW, text: id, problem });
  const talk = chats({ openId: "office", waiting: [waiting("x", null), waiting("y", "failed")] as never }).talk!;
  assert.deepEqual(talk.messages.state === "ready" && talk.messages.items.map((one) => one.way), ["sending", "failed"]);
});

test("a history that has not come is loading, or offline without a line, never empty", () => {
  assert.equal(chats({ openId: "office" }).talk!.messages.state, "loading");
  assert.equal(chats({ openId: "office", online: false }).talk!.messages.state, "offline");
});
