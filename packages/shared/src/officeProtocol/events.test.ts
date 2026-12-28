import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { CLIENT_EVENT_VALIDATORS, SERVER_EVENT_VALIDATORS, isClientEvent, isServerEvent } from "./events.js";
import { clientEventExamples, serverEventExamples } from "./events.examples.js";

for (const [direction, catalog, examples, validate] of [
  ["client", CLIENT_EVENT_VALIDATORS, clientEventExamples, isClientEvent],
  ["server", SERVER_EVENT_VALIDATORS, serverEventExamples, isServerEvent],
] as const) {
  test(`${direction} event examples cover the complete catalog and validate after JSON round trip`, () => {
    assert.deepEqual(Object.keys(examples).sort(), Object.keys(catalog).sort());
    for (const [event, value] of Object.entries(examples)) assert.equal(validate(event, JSON.parse(JSON.stringify(value))), true, event);
    assert.equal(validate("__proto__", {}), false);
    assert.equal(validate("constructor", {}), false);
    assert.equal(validate("future-event", {}), false);
  });
  test(`${direction} event payloads reject wrong types and undeclared private fields`, () => {
    for (const [event, value] of Object.entries(examples)) {
      assert.equal(validate(event, []), false, event);
      assert.equal(validate(event, 1), false, event);
      if (value !== null && typeof value === "object") assert.equal(validate(event, { ...value, sessionToken: "must-never-travel" }), false, event);
    }
  });
}

test("movement validation rejects impossible numbers, wrong option types and coordinate spoofing fields", () => {
  for (const invalid of [
    { x: NaN, z: 0 }, { x: 0, z: Infinity }, { x: 1.1, z: 0 },
    { x: 0, z: 0, moveSeq: 0 }, { x: 0, z: 0, moveSeq: 2 ** 32 },
    { x: 0, z: 0, sprint: "true" }, { x: 0, z: 0, facingYaw: Infinity },
    { x: 0, z: 0, username: "another-account" },
  ]) assert.equal(isClientEvent("input", invalid), false);
  assert.equal(isClientEvent("input", { x: 0, z: 0, moveSeq: 2 ** 32 - 1 }), true);
});

test("privacy-sensitive event snapshots keep their existing validation", () => {
  assert.equal(isClientEvent("private-zone-command", { ...clientEventExamples["private-zone-command"] as object, expectedRevision: -1 }), false);
  assert.equal(isServerEvent("private-zone-access", { ...serverEventExamples["private-zone-access"] as object, pendingKnocks: [null] }), false);
  assert.equal(isServerEvent("conversation-snapshot", { ...serverEventExamples["conversation-snapshot"] as object, conversation: { members: [] } }), false);
  assert.equal(isServerEvent("spotlight-requests", { incoming: [], outgoing: [{ id: "r", fromUsername: "alice", targetUsername: "bob", expiresAtMs: Infinity }] }), false);
});

test("every literal room registration and delivery has an event contract", () => {
  const directory = fileURLToPath(new URL("../../../server/src/offices/", import.meta.url));
  const files = readdirSync(directory).filter(name => name.endsWith(".ts") && !name.endsWith(".test.ts"));
  const missing = new Set<string>();
  for (const name of files) {
    const source = readFileSync(`${directory}/${name}`, "utf8");
    for (const match of source.matchAll(/\.onMessage\("([^"*]+)"/g)) if (!(match[1]! in CLIENT_EVENT_VALIDATORS)) missing.add(`client ${match[1]}`);
    for (const match of source.matchAll(/\.(?:broadcast|send)\("([^"*]+)"/g)) if (!(match[1]! in SERVER_EVENT_VALIDATORS)) missing.add(`server ${match[1]}`);
  }
  assert.deepEqual([...missing].sort(), []);
});


test("status wire validation is independent of the current wall clock", () => {
  for (const expiresAtMs of [0, 1, 1700000000000, 2200000000000, null]) {
    assert.equal(isClientEvent("user-status", { status: "available", customStatus: { text: "Coffee", emoji: "☕", expiresAtMs } }), true);
  }
  for (const expiresAtMs of [-1, 1.5, Infinity, "tomorrow"]) {
    assert.equal(isClientEvent("user-status", { status: "available", customStatus: { text: "Coffee", emoji: "☕", expiresAtMs } }), false);
  }
});
