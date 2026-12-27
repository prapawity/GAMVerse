import assert from "node:assert/strict";
import test from "node:test";
import { PlayerState, type RoomLayoutZone } from "@gammyverse/shared";
import { DeskMessages } from "./deskMessages.js";
const OFFICE_ID = "00000000-0000-4000-8000-000000000001";
const DESK_ID = "00000000-0000-4000-8000-000000000002";
const ZONE: RoomLayoutZone = { id: "zone", kind: "private", name: "Desk", x: 12, z: 14, width: 4, depth: 4, color: "#ffffff" };
function fixture() {
  let player: PlayerState | undefined = new PlayerState();
  const events: unknown[] = [];
  const starts: unknown[] = [];
  const lookups: unknown[] = [];
  const client = { sessionId: "session", send: (_event: string, payload: unknown) => { events.push(payload); } };
  const state = { username: () => "alice", player: () => player, start: (...args: unknown[]) => { starts.push(args); return true; } };
  const destination = async (...args: unknown[]) => { lookups.push(args); return { desk: { id: DESK_ID, officeId: OFFICE_ID, zoneId: ZONE.id, ownerUsername: "alice" }, zone: ZONE }; };
  return { events, starts, lookups, client, state, destination, leave: () => { player = undefined; } };
}
test("desk travel resolves authenticated identity and authoritative geometry", async () => {
  const f = fixture();
  await new DeskMessages(OFFICE_ID, f.state, { destination: f.destination }).command(f.client, { deskId: DESK_ID });
  assert.deepEqual(f.lookups, [["alice", OFFICE_ID, DESK_ID]]);
  assert.equal(f.starts[0] && (f.starts[0] as unknown[])[2], ZONE);
  assert.deepEqual(f.events, [], "the walk itself tells the person how it goes");
});
test("a desk that is not theirs any more is refused with words", async () => {
  const f = fixture();
  await new DeskMessages(OFFICE_ID, { ...f.state, start: () => false }, { destination: f.destination }).command(f.client, { deskId: DESK_ID });
  assert.deepEqual(f.events, [{ status: "unreachable", message: "This desk route is unavailable. Try again." }]);
});
test("invalid coordinates and denied ownership never start a route and produce terminal feedback", async () => {
  const f = fixture();
  const messages = new DeskMessages(OFFICE_ID, f.state, { destination: async () => { throw new Error("Claim this desk before returning to it."); } });
  await messages.command(f.client, { deskId: DESK_ID, x: 99 });
  await messages.command(f.client, { deskId: DESK_ID });
  assert.deepEqual(f.starts, []);
  assert.equal(f.events.length, 2);
  assert.deepEqual(f.events[1], { status: "unreachable", message: "Claim this desk before returning to it." });
});
test("a disconnected player cannot resume a delayed desk lookup", async () => {
  const f = fixture();
  let finish!: () => void;
  const destination = () => new Promise<Awaited<ReturnType<typeof f.destination>>>(resolve => { finish = () => { void f.destination().then(resolve); }; });
  const command = new DeskMessages(OFFICE_ID, f.state, { destination }).command(f.client, { deskId: DESK_ID });
  f.leave(); finish(); await command;
  assert.deepEqual(f.starts, []);
});

test("new travel or map refresh invalidates a delayed desk success", async () => {
  for (const invalidation of ["intent", "map"] as const) {
    const f = fixture();
    let finish!: () => void;
    const destination = () => new Promise<Awaited<ReturnType<typeof f.destination>>>(resolve => { finish = () => { void f.destination().then(resolve); }; });
    const messages = new DeskMessages(OFFICE_ID, f.state, { destination });
    const command = messages.command(f.client, { deskId: DESK_ID });
    if (invalidation === "map") messages.invalidateAll(); else messages.invalidate(f.client.sessionId);
    finish(); await command;
    assert.deepEqual(f.starts, [], invalidation); assert.deepEqual(f.events, [], invalidation);
  }
});
test("a stale denied lookup cannot terminate newer navigation feedback", async () => {
  const f = fixture();
  let reject!: (error: Error) => void;
  const destination = () => new Promise<Awaited<ReturnType<typeof f.destination>>>((_resolve, fail) => { reject = fail; });
  const messages = new DeskMessages(OFFICE_ID, f.state, { destination });
  const command = messages.command(f.client, { deskId: DESK_ID });
  messages.invalidate(f.client.sessionId); reject(new Error("Desk removed")); await command;
  assert.deepEqual(f.events, []);
});
test("a person who asks too often gets an answer but no lookup", async () => {
  const f = fixture();
  await new DeskMessages(OFFICE_ID, { ...f.state, admit: () => false }, { destination: f.destination }).command(f.client, { deskId: DESK_ID });
  assert.deepEqual([f.lookups, f.starts], [[], []]);
  assert.deepEqual(f.events, [{ status: "unreachable", message: "Desk lookup is busy. Try again shortly." }]);
});

test("every answer carries the number of its press, also when Stop or a new map ends the lookup", async () => {
  const f = fixture();
  const messages = new DeskMessages(OFFICE_ID, f.state, { destination: f.destination });
  const press = { deskId: DESK_ID, requestId: "press-1" };
  await messages.command(f.client, press);
  assert.equal((f.starts[0] as unknown[])[3], "press-1");
  const denied = new DeskMessages(OFFICE_ID, f.state, { destination: async () => { throw new Error("Claim this desk before returning to it."); } });
  await denied.command(f.client, press);
  assert.deepEqual(f.events.splice(0), [{ status: "unreachable", message: "Claim this desk before returning to it.", requestId: "press-1" }]);
  const stopped = messages.command(f.client, press);
  messages.invalidate(f.client.sessionId, { status: "cancelled" });
  messages.invalidate(f.client.sessionId, { status: "cancelled" });
  await stopped;
  const changed = messages.command(f.client, press);
  messages.invalidateAll({ status: "cancelled", message: "The office changed." });
  await changed;
  assert.deepEqual(f.events, [{ status: "cancelled", requestId: "press-1" }, { status: "cancelled", message: "The office changed.", requestId: "press-1" }]);
  assert.equal(f.starts.length, 1);
});

test("a cancelled lookup permits a newer press before the old lookup completes", async () => {
  for (const staleFirst of [false, true]) {
    const f = fixture();
    const finish: (() => void)[] = [];
    const destination = () => new Promise<Awaited<ReturnType<typeof f.destination>>>(resolve => { finish.push(() => { void f.destination().then(resolve); }); });
    const messages = new DeskMessages(OFFICE_ID, { ...f.state, admit: () => true }, { destination });
    const old = messages.command(f.client, { deskId: DESK_ID, requestId: "old" });
    messages.invalidate(f.client.sessionId);
    const newer = messages.command(f.client, { deskId: DESK_ID, requestId: "new" });
    assert.equal(finish.length, 2, "a cancelled lookup does not block a new press");
    if (staleFirst) { finish[0](); await old; }
    finish[1](); await newer;
    if (!staleFirst) { finish[0](); await old; }
    assert.equal(f.starts.length, 1);
    assert.equal((f.starts[0] as unknown[])[3], "new");
    assert.deepEqual(f.events, []);
  }
});

test("stale completion cannot erase a newer lookup's cancellation or duplicate guard", async () => {
  for (const action of ["cancel", "duplicate"] as const) {
    const f = fixture();
    const finish: (() => void)[] = [];
    const destination = () => new Promise<Awaited<ReturnType<typeof f.destination>>>(resolve => { finish.push(() => { void f.destination().then(resolve); }); });
    const messages = new DeskMessages(OFFICE_ID, f.state, { destination });
    const old = messages.command(f.client, { deskId: DESK_ID, requestId: "old" });
    messages.invalidate(f.client.sessionId);
    const newer = messages.command(f.client, { deskId: DESK_ID, requestId: "new" });
    assert.equal(finish.length, 2);
    finish[0](); await old;
    if (action === "cancel") messages.invalidateAll({ status: "cancelled" });
    else await messages.command(f.client, { deskId: DESK_ID, requestId: "duplicate" });
    assert.equal(finish.length, 2, "a valid pending lookup refuses a duplicate");
    finish[1](); await newer;
    assert.deepEqual(f.starts, []);
    assert.deepEqual(f.events, action === "cancel"
      ? [{ status: "cancelled", requestId: "new" }]
      : [{ status: "unreachable", requestId: "duplicate", message: "Desk lookup is busy. Try again shortly." }]);
  }
});

test("a cancelled pending lookup still requires the limiter to admit a new press", async () => {
  const f = fixture();
  let admitted = true;
  let lookups = 0;
  let finish!: () => void;
  const destination = () => new Promise<Awaited<ReturnType<typeof f.destination>>>(resolve => {
    lookups++;
    finish = () => { void f.destination().then(resolve); };
  });
  const messages = new DeskMessages(OFFICE_ID, { ...f.state, admit: () => admitted }, { destination });
  const old = messages.command(f.client, { deskId: DESK_ID, requestId: "old" });
  messages.invalidate(f.client.sessionId);
  admitted = false;
  await messages.command(f.client, { deskId: DESK_ID, requestId: "new" });
  assert.equal(lookups, 1);
  finish(); await old;
  assert.deepEqual(f.starts, []);
  assert.deepEqual(f.events, [{ status: "unreachable", requestId: "new", message: "Desk lookup is busy. Try again shortly." }]);
});
