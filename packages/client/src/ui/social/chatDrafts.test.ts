import assert from "node:assert/strict";
import test from "node:test";
import { CHAT_ANSWER_LIMIT_MS, returnToDraft, SentMessages, storedDrafts, withDraft, type ChatDrafts } from "./chatDrafts.js";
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

const waiting = (box: SentMessages) => box.waiting.map(({ thread, text, problem }) => [thread, text, problem]);

test("a refused message stays in its own conversation with the reason, and is sent again from there", () => {
  const box = new SentMessages();
  box.sent({ thread: "office", text: "first" }, 1); box.sent({ thread: "dm:ann", text: "second " }, 2);
  const refused = box.refused({ reason: "tooFast", scope: "dm", targetUsername: "ann", text: "second " });
  assert.deepEqual([refused?.thread, refused?.problem], ["dm:ann", "tooFast"]);
  assert.deepEqual(waiting(box), [["office", "first", null], ["dm:ann", "second ", "tooFast"]]);
  assert.equal(box.refused({ error: "an older server" })?.problem, "failed", "then it was the first one on its way");
  assert.equal(box.refused({ error: "nothing is on its way" }), null);
  assert.equal(box.take(refused!.id)?.text, "second ");
  assert.deepEqual(waiting(box), [["office", "first", "failed"]]);
});

test("words that go back into the field stand before what was typed since", () => {
  assert.deepEqual(returnToDraft({ "dm:ann": "typed since" }, { thread: "dm:ann", text: "second " }), { "dm:ann": "second \ntyped since" });
});

test("when the line breaks only messages that never came back are in doubt, and one that arrived after all is gone", () => {
  const box = new SentMessages();
  box.sent({ thread: "dm:ann", text: "  arrived " }, 1); box.sent({ thread: "dm:ann", text: "lost" }, 2);
  box.arrived(mine("arrived"), "me");
  box.arrived(mine("lost", { senderUsername: "ann", recipientUsername: "me" }), "me");
  assert.deepEqual(box.lost().map(({ text }) => text), ["lost"]);
  assert.deepEqual(waiting(box), [["dm:ann", "lost", "lineBroke"]]);
  assert.deepEqual(box.lost(), []);
  box.arrived(mine("lost"), "me");
  assert.deepEqual(waiting(box), []);
});

test("a message without any answer is in doubt after 8 s, can be sent again, and is gone when it arrives late", () => {
  const box = new SentMessages();
  assert.equal(box.overdueInMs(0), null);
  box.sent({ thread: "dm:ann", text: "hello" }, 1_000); box.sent({ thread: "office", text: "later" }, 5_000);
  assert.equal(box.overdueInMs(1_500), CHAT_ANSWER_LIMIT_MS - 500);
  assert.deepEqual(box.overdue(1_000 + CHAT_ANSWER_LIMIT_MS - 1), []);
  assert.deepEqual(box.overdue(1_000 + CHAT_ANSWER_LIMIT_MS).map(({ text }) => text), ["hello"]);
  assert.deepEqual(waiting(box), [["dm:ann", "hello", "noAnswer"], ["office", "later", null]]);
  assert.deepEqual(box.overdue(1_000 + CHAT_ANSWER_LIMIT_MS), [], "it is said once");
  assert.equal(box.overdueInMs(9_000), 4_000, "then the next one");
  assert.deepEqual(box.lost().map(({ text }) => text), ["later"]);
  box.arrived(mine("hello"), "me");
  assert.deepEqual(waiting(box), [["office", "later", "lineBroke"]]);
});
