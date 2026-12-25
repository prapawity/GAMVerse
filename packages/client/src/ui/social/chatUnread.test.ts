import assert from "node:assert/strict";
import test from "node:test";
import { CHAT_UNREAD_CAP, type ChatThreadSummary } from "@gammyverse/shared";
import type { ChatMessage } from "./chatTypes";
import { chatThreadLabel, chatThreads, unreadLabel } from "./chatPresentation";
import { addUnread, clearUnread, mergeUnread, readUpdate } from "./chatUnread";

const message = (id: string, senderUsername: string, recipientUsername?: string, scope: ChatMessage["scope"] = recipientUsername ? "dm" : "office"): ChatMessage => ({ id, officeId: "o", scope, senderUsername, recipientUsername, text: id, createdAt: "", sessionId: "" });
const summary = (thread: string, unread: number, lastId?: string, displayName?: string): ChatThreadSummary => ({ thread, unread, displayName, ...(lastId ? { lastMessage: { id: lastId, senderUsername: "x", text: "", createdAt: "" } } : {}) });

test("messages written while the person was away are unread and listed, with the name people know", () => {
  const summaries = [summary("office", 2, "40"), summary("dm:ann", 1, "41", "Ann B."), summary("dm:tom", 0, "9", "Tom")];
  assert.deepEqual(mergeUnread({}, summaries, [], "me", null), { office: 2, "dm:ann": 1, "dm:tom": 0 });
  assert.deepEqual(chatThreads([], "me", [], summaries), ["nearby", "office", "dm:ann", "dm:tom"]);
  assert.deepEqual([chatThreadLabel("dm:ann", summaries), chatThreadLabel("dm:new", summaries), chatThreadLabel("office", summaries)], ["Ann B.", "new", "Office"]);
});

test("a message that arrives while the list loads counts once, whether or not the list has it already", () => {
  const live = [message("42", "ann", "me"), message("43", "me", "ann"), message("44", "tom")];
  const before = { nearby: 3, "dm:ann": 1, office: 1 };
  assert.deepEqual(mergeUnread(before, [summary("office", 0, "40"), summary("dm:ann", 0, "41")], live, "me", null), { nearby: 3, office: 1, "dm:ann": 1 });
  assert.deepEqual(mergeUnread(before, [summary("office", 1, "44"), summary("dm:ann", 1, "43")], live, "me", null), { nearby: 3, office: 1, "dm:ann": 1 });
  assert.deepEqual(mergeUnread(before, [summary("office", 1, "44"), summary("dm:ann", 1, "43")], live, "me", "dm:ann"), { nearby: 3, office: 1, "dm:ann": 0 });
});

test("the server hears once how far a conversation was read, and never about nearby messages", () => {
  const messages = [message("9", "ann", "me"), message("10", "ann", "me"), message("99", "tom")];
  assert.deepEqual(readUpdate("dm:ann", messages, "me", new Map()), { thread: "dm:ann", lastReadId: "10" }, "10 is later than 9");
  assert.equal(readUpdate("dm:ann", messages, "me", new Map([["dm:ann", "10"]])), null);
  assert.equal(readUpdate("dm:tom", messages, "me", new Map()), null);
  assert.equal(readUpdate("nearby", [message("x-1", "ann", undefined, "nearby")], "me", new Map()), null);
});

test("newest conversation first, a just opened one on top, and long counts end", () => {
  const messages = [message("9", "ann", "me"), message("10", "me", "bob")];
  assert.deepEqual(chatThreads(messages, "me", ["office", "dm:new", "dm:ann"], [summary("dm:tom", 0, "200")]), ["nearby", "office", "dm:new", "dm:tom", "dm:bob", "dm:ann"]);
  let counts = {};
  for (let i = 0; i < CHAT_UNREAD_CAP + 5; i++) counts = addUnread(counts, "office");
  assert.equal(unreadLabel((counts as Record<string, number>).office!), "99+");
  assert.equal(unreadLabel(7), "7");
  assert.deepEqual(clearUnread(counts, "office"), { office: 0 });
});
