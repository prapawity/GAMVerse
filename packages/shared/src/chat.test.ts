import assert from "node:assert/strict";
import test from "node:test";
import {
  CHAT_MAX_TEXT_CHARS,
  dmThread,
  dmThreadUsername,
  isValidChatReadUpdate,
  isValidChatSend,
  normalizeChatText,
} from "./chat.js";

test("chat requires valid scope, bounded non-empty text and a DM target", () => {
  assert.equal(isValidChatSend({ scope: "office", text: "hello" }), true);
  assert.equal(
    isValidChatSend({ scope: "dm", text: "hello", targetUsername: "bob" }),
    true,
  );
  for (const payload of [
    { scope: "dm", text: "hello" },
    { scope: "other", text: "hello" },
    { scope: "office", text: "  " },
    { scope: "office", text: "x".repeat(CHAT_MAX_TEXT_CHARS + 1) },
    { scope: "dm", text: "hi", targetUsername: "  " },
  ])
    assert.equal(isValidChatSend(payload), false);
  assert.equal(normalizeChatText("  hello\r\nworld\u0000  "), "hello\nworld");
});

test("a read mark names the office or a direct conversation, and a stored message", () => {
  assert.equal(isValidChatReadUpdate({ thread: "office", lastReadId: "12" }), true);
  assert.equal(isValidChatReadUpdate({ thread: dmThread("bob"), lastReadId: "9223372036854775807" }), true);
  assert.deepEqual([dmThreadUsername(dmThread("bob")), dmThreadUsername("office")], ["bob", null]);
  for (const update of [
    null, {}, { thread: "office" }, { thread: "nearby", lastReadId: "1" }, { thread: "dm:", lastReadId: "1" },
    { thread: "dm:Bob", lastReadId: "1" }, { thread: "dm:not a name", lastReadId: "1" }, { thread: "office", lastReadId: 12 },
    { thread: "office", lastReadId: "0" }, { thread: "office", lastReadId: "-1" }, { thread: "office", lastReadId: "1; DROP TABLE" },
    { thread: "office", lastReadId: "9223372036854775808" },
  ]) assert.equal(isValidChatReadUpdate(update), false, JSON.stringify(update));
});
