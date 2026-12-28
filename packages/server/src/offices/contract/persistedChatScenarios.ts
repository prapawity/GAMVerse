import assert from "node:assert/strict";
import type { ChatMessage } from "@gammyverse/shared";
import type { RustOffice } from "./rustOfficeServer.js";

/** Rust realtime and the unchanged Node API use the same history, activity and read records. */
export async function persistedChatCase(office: RustOffice) {
  const writer = await office.join("persisted_writer");
  const reader = await office.join("persisted_reader");
  const bystander = await office.join("persisted_bystander");
  writer.send("chat", { scope: "dm", text: "stored from Rust", targetUsername: "persisted_reader" });
  const direct = await reader.message<ChatMessage>("chat-message");
  assert.equal(direct.text, "stored from Rust");
  assert.deepEqual(await office.chatHistory("persisted_reader", "dm", "persisted_writer"), [Object.fromEntries(Object.entries(direct).filter(([key]) => key !== "sessionId"))]);
  assert.deepEqual(await office.chatHistory("persisted_bystander", "dm", "persisted_writer", direct.id), [], "another conversation's cursor reveals no content");
  const threads = await office.chatThreads("persisted_reader");
  assert.equal(threads.find(thread => thread.thread === "dm:persisted_writer")?.unread, 1);
  assert.equal((await office.chatThreads("persisted_bystander")).some(thread => thread.thread !== "office"), false);
  await office.chatRead("persisted_reader", "dm:persisted_writer", direct.id);
  assert.equal((await office.chatThreads("persisted_reader")).find(thread => thread.thread === "dm:persisted_writer")?.unread, 0);
  assert.equal((await office.chatActivity("persisted_reader")).some(message => message.id === direct.id), true);
  assert.equal((await office.chatActivity("persisted_bystander")).some(message => message.id === direct.id), false);
  const node = await office.nodeChat("persisted_reader", "reply from Node", "persisted_writer");
  assert.deepEqual((await office.chatHistory("persisted_writer", "dm", "persisted_reader")).map(message => message.text), ["stored from Rust", "reply from Node"]);
  assert.equal((await office.chatThreads("persisted_writer")).find(thread => thread.thread === "dm:persisted_reader")?.lastMessage?.id, node.id);
  reader.send("chat", { scope: "office", text: "stored public" });
  const publicMessage = await bystander.message<ChatMessage>("chat-message");
  assert.equal(publicMessage.text, "stored public");
  assert.equal((await office.chatHistory("persisted_bystander", "office")).at(-1)?.id, publicMessage.id);
  await reader.leave();
  bystander.send("chat", { scope: "dm", text: "waiting while away", targetUsername: "persisted_reader" });
  const offlineMessage = await bystander.message<ChatMessage>("chat-message", message => message.text === "waiting while away");
  assert.equal((await office.chatHistory("persisted_reader", "dm", "persisted_bystander")).at(-1)?.id, offlineMessage.id);
  assert.equal((await office.chatThreads("persisted_reader")).find(thread => thread.thread === "dm:persisted_bystander")?.unread, 1);
  await office.removeMember("persisted_reader");
  await assert.rejects(office.chatHistory("persisted_reader", "office"), /Office access denied/);
  await assert.rejects(office.chatThreads("persisted_reader"), /Office access denied/);
  await assert.rejects(office.chatActivity("persisted_reader"), /Office access denied/);
  await assert.rejects(office.chatRead("persisted_reader", "office", publicMessage.id), /Office access denied/);
  await assert.rejects(office.chatHistory("persisted_writer", "dm", "persisted_reader"), /Recipient is not an office member/);
  await assert.rejects(office.chatRead("persisted_writer", "dm:persisted_reader", direct.id), /Recipient is not an office member/);
}
