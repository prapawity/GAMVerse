import assert from "node:assert/strict";
import test from "node:test";
import { CHAT_DRAFT_WORDS, ChatOutbox, refusalText, returnToDraft, storedDrafts, withDraft, type ChatDrafts } from "./chatDrafts.js";
import type { ChatMessage } from "./chatTypes.js";

function place() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }, removeItem: (key: string) => { values.delete(key); }, values };
}
const mine = (text: string, more: Partial<ChatMessage> = {}): ChatMessage => ({ id: "1", officeId: "o", scope: "dm", senderUsername: "me", recipientUsername: "ann", text, createdAt: "", sessionId: "s", ...more });

test("words written to one person never stand in the box of another conversation", () => {
  const drafts = withDraft(withDraft({}, "dm:ann", "about my salary"), "office", "hello all");
  assert.equal(drafts["dm:ann"], "about my salary");
  assert.equal(drafts["office"], "hello all");
  assert.equal(drafts["dm:ben"], undefined);
  assert.deepEqual(withDraft(drafts, "office", ""), { "dm:ann": "about my salary" });
});

test("drafts are there again after a reload, for the same person in the same office only", () => {
  const browser = place();
  storedDrafts("office-1", "me", browser).write("dm:ann", "half a sent");
  assert.deepEqual(storedDrafts("office-1", "me", browser).read(), { "dm:ann": "half a sent" });
  assert.deepEqual(storedDrafts("office-1", "you", browser).read(), {});
  assert.deepEqual(storedDrafts("office-2", "me", browser).read(), {});
  storedDrafts("office-1", "me", browser).write("dm:ann", "");
  assert.equal(browser.values.size, 0, "nothing stays behind after sending");
});

test("a second window does not wipe out the words of the first", () => {
  const browser = place(), first = storedDrafts("o", "me", browser), second = storedDrafts("o", "me", browser);
  first.write("dm:ann", "one"); second.write("office", "two");
  assert.deepEqual(first.read(), { "dm:ann": "one", office: "two" });
});

test("a full or broken store never breaks the chat", () => {
  const broken = { getItem: () => "{no", setItem: () => { throw new Error("full"); }, removeItem: () => undefined };
  assert.deepEqual(storedDrafts("o", "me", broken).read(), {});
  assert.doesNotThrow(() => storedDrafts("o", "me", broken).write("office", "x"));
  let many: ChatDrafts = {};
  for (let index = 0; index < 60; index += 1) many = withDraft(many, `dm:p${index}`, "x");
  assert.deepEqual([Object.keys(many).length, many["dm:p9"], many["dm:p59"]], [50, undefined, "x"]);
});

test("a refused message goes back to its own conversation, before what was typed since", () => {
  const outbox = new ChatOutbox();
  outbox.sent({ thread: "office", text: "first" }); outbox.sent({ thread: "dm:ann", text: "second " });
  const refused = outbox.refused({ error: "no", scope: "dm", targetUsername: "ann", text: "second " });
  assert.deepEqual(refused, { thread: "dm:ann", text: "second " });
  assert.deepEqual(returnToDraft({ "dm:ann": "typed since" }, refused!), { "dm:ann": "second \ntyped since" });
  assert.deepEqual(outbox.refused({ error: "an older server" }), { thread: "office", text: "first" });
  assert.equal(outbox.refused({ error: "nothing is on its way" }), null);
});

test("the reason of a refusal is said, and where the message went when another conversation is open", () => {
  const unsent = { thread: "dm:ann", text: "x" };
  assert.match(refusalText({ reason: "tooFast" }, unsent, "dm:ann", "Ann"), /too many messages/);
  assert.match(refusalText({ reason: "readerGone" }, unsent, "dm:ann", "Ann"), /not in the office any more/);
  assert.equal(refusalText({ error: "Internal error 42" }, unsent, "dm:ann", "Ann"), CHAT_DRAFT_WORDS.notSent.failed, "no text of the program reaches the screen");
  assert.match(refusalText({ reason: "tooFast" }, unsent, "office", "Ann"), /Your message to Ann is back/);
});

test("only messages that never came back are given back when the line breaks", () => {
  const outbox = new ChatOutbox();
  outbox.sent({ thread: "dm:ann", text: "  arrived " }); outbox.sent({ thread: "dm:ann", text: "lost" });
  outbox.arrived(mine("arrived"), "me");
  outbox.arrived(mine("lost", { senderUsername: "ann", recipientUsername: "me" }), "me");
  assert.deepEqual(outbox.lost(), [{ thread: "dm:ann", text: "lost" }]);
  assert.deepEqual(outbox.lost(), []);
});
