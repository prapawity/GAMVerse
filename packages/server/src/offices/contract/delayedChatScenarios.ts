import assert from "node:assert/strict";
import type { ChatMessage } from "@gammyverse/shared";
import { observe } from "./connection.js";
import type { RustOffice } from "./rustOfficeServer.js";

/** Table locks belong only to the fixture's disposable database and always roll back. */
export async function delayedChatCases(office: RustOffice) {
  const changes = ["sender_remove", "sender_return", "target_remove", "target_return", "target_takeover"] as const;
  for (const [index, change] of changes.entries()) {
    const senderName = `slow${index}_sender`, targetName = `slow${index}_target`;
    const sender = await office.join(senderName, { x: -17, z: 8 });
    let target = await office.join(targetName, { x: -17, z: 10 });
    const witness = await office.join(`slow${index}_witness`, { x: -17, z: 12 });
    const held = await office.holdChatWrites();
    const startX = witness.person()!.x; // person() is the live object
    try {
      sender.send("chat", { scope: "dm", text: `delayed ${change}`, targetUsername: targetName });
      await observe("Rust chat insert waits for the PostgreSQL lock", asyncWaiting(held.waiting));
      witness.send("input", { x: -1, z: 0, moveSeq: 31 });
      await observe("movement continues while chat storage waits", () => { const person = witness.person(); return person && person.lastMoveSeq === 31 && person.x < startX - 0.1 || undefined; });
      witness.send("input", { x: 0, z: 0, moveSeq: 32 });
      if (change === "sender_remove") await office.removeMember(senderName);
      if (change === "sender_return") await sender.dropAndReturn();
      if (change === "target_remove") await office.removeMember(targetName);
      if (change === "target_return") await target.dropAndReturn();
      if (change === "target_takeover") target = await office.join(targetName);
    } finally { await held.release(); }
    if (change === "target_return" || change === "target_takeover") {
      assert.equal((await target.message<ChatMessage>("chat-message")).text, `delayed ${change}`);
      assert.equal((await sender.message<ChatMessage>("chat-message")).text, `delayed ${change}`);
    }
    if (change === "target_remove") {
      assert.equal((await sender.message<{ error: string }>("chat-error")).error, "Chat could not be sent.");
    }
    // A public barrier follows storage release. Any stale private delivery would precede it.
    witness.send("chat", { scope: "office", text: `barrier ${change}` });
    if (change === "sender_remove" || change === "sender_return") {
      assert.equal((await target.message<ChatMessage>("chat-message")).text, `barrier ${change}`);
      if (change === "sender_return") assert.equal((await sender.message<ChatMessage>("chat-message")).text, `barrier ${change}`);
    }
    if (change === "target_remove") assert.equal((await sender.message<ChatMessage>("chat-message")).text, `barrier ${change}`);
    await witness.message<ChatMessage>("chat-message", message => message.text === `barrier ${change}`);
    await witness.leave();
    await target.leave();
    await sender.leave();
  }
}

// observe() uses synchronous reads, so this small probe starts one bounded query at a time.
function asyncWaiting(check: () => Promise<boolean>): () => true | undefined {
  let ready = false, pending = false, failure: unknown;
  return () => {
    if (failure) throw failure;
    if (ready) return true;
    if (!pending) { pending = true; void check().then(value => { ready = value; pending = false; }, error => { failure = error; pending = false; }); }
    return undefined;
  };
}
