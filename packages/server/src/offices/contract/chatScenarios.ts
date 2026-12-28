import assert from "node:assert/strict";
import type { ChatMessage, ConversationSnapshot } from "@gammyverse/shared";
import type { Office } from "./connection.js";
type Scenario = (name: string, run: (office: Office) => Promise<void>) => void;
export function chatCases(scenario: Scenario) {
  scenario("chat normalizes text and echoes a direct message only inside its conversation", async office => {
    const alice = await office.join("chat_normalizer");
    const bob = await office.join("chat_recipient");
    const other = await office.join("chat_bystander");
    alice.send("chat", { scope: "dm", text: " \u0000first\r\nsecond\rthird\u007f ", targetUsername: "chat_recipient" });
    const message = await bob.message<ChatMessage>("chat-message");
    assert.equal(message.text, "first\nsecond\nthird");
    assert.equal(message.scope, "dm");
    assert.equal(message.senderUsername, "chat_normalizer");
    assert.equal(message.recipientUsername, "chat_recipient");
    assert.match(message.id, /^[1-9]\d*$/);
    assert.equal((await alice.message<ChatMessage>("chat-message")).id, message.id);
    bob.send("chat", { scope: "office", text: "public barrier" });
    assert.equal((await other.message<ChatMessage>("chat-message")).text, "public barrier");
  });
  scenario("chat refuses a missing direct recipient and restores the original draft", async office => {
    const alice = await office.join("chat_missing_writer");
    const payload = { scope: "dm", text: "private draft", targetUsername: "visitor" };
    alice.send("chat", payload);
    assert.deepEqual(await alice.message("chat-error"), { error: "Chat could not be sent.", reason: "readerGone", ...payload });
  });
  scenario("chat rate limits a second immediate press with the reference refusal", async office => {
    const alice = await office.join("chat_rate_writer");
    alice.send("chat", { scope: "office", text: "first" });
    const payload = { scope: "dm", targetUsername: "chat_rate_writer", text: "second" };
    alice.send("chat", payload);
    assert.deepEqual(await alice.message("chat-error"), { error: "Chat could not be sent.", reason: "tooFast", ...payload });
    assert.equal((await alice.message<ChatMessage>("chat-message")).text, "first");
  });
  scenario("nearby chat follows the live conversation and excludes a distant bystander", async office => {
    const alice = await office.join("chat_near_writer", { x: -15, z: 10 });
    const bob = await office.join("chat_near_reader", { x: -14, z: 10 });
    const other = await office.join("chat_far_reader", { x: 19, z: 18 });
    await alice.message<ConversationSnapshot>("conversation-snapshot", s => s.conversation?.kind === "proximity" && s.conversation.members.length === 2);
    alice.send("chat", { scope: "nearby", text: "nearby only" });
    const message = await bob.message<ChatMessage>("chat-message");
    assert.equal(message.text, "nearby only");
    assert.match(message.id, /^[0-9a-f-]{36}$/);
    bob.send("chat", { scope: "office", text: "public follows nearby" });
    assert.equal((await other.message<ChatMessage>("chat-message")).text, "public follows nearby");
  });
}
