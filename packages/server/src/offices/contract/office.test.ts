import assert from "node:assert/strict";
import test, { after } from "node:test";
import { startOfficeServer } from "./officeServer.js";
import { roomPropSeatReference, type ConversationSnapshot, type JourneyStatus, type PrivateZoneAccessSnapshot, type PrivateZoneResult } from "@gammyverse/shared";
import { type Connection, type Office, type Person, observe } from "./connection.js";

const server = await startOfficeServer();
after(() => server?.stop());

const SCENARIO_LIMIT_MS = 40_000;
function scenario(name: string, run: (office: Office) => Promise<void>) {
  test(name, { timeout: SCENARIO_LIMIT_MS }, async t => {
    if (!server) return t.skip("Sandbox denied listen on 127.0.0.1 (EPERM)");
    await run(server.office(t));
  });
}

scenario("a member joins, an outsider is refused and a second tab cannot silently take over", async office => {
  await assert.rejects(office.join("visitor"), { code: 403 });
  const alice = await office.join("alice", { x: -4, z: 1 });
  assert.equal(alice.person()?.username, "alice");
  assert.equal(alice.person()?.x, -4);
  await assert.rejects(office.join("alice", undefined, true), { code: 409 });
  const next = await office.join("alice");
  assert.equal((await alice.closed()).code, 4011);
  assert.equal(next.person()?.x, -4);
  assert.equal(next.person(alice.id), undefined);
});

function untilPerson(line: Connection, label: string, accept: (person: Person) => boolean, id = line.id) {
  return observe(label, () => {
    const person = line.person(id);
    return person && accept(person) ? person : undefined;
  });
}
async function journey(line: Connection, event: string, payload: object, requestId: string) {
  line.send(event, { ...payload, requestId });
  return line.message<JourneyStatus>("auto-move-status", m => m.requestId === requestId && m.status !== "started");
}

scenario("walking, stopping and turning are visible to another person", async office => {
  const walker = await office.join("alice", { x: -10, z: 0 });
  const other = await office.join("bob", { x: -10, z: 2 });
  walker.send("input", { x: 1, z: 0, moveSeq: 1 });
  await untilPerson(other, "walk and face east", p => p.x > -10 && Math.abs(p.rotation - Math.PI / 2) < 0.01, walker.id);
  walker.send("input", { x: 0, z: 0, moveSeq: 2, facingYaw: -1.5 });
  const { x } = await untilPerson(other, "stop and turn", p => p.rotation === -1.5, walker.id);
  walker.send("input", { x: 0, z: 0, moveSeq: 3, facingYaw: 0.5 });
  assert.equal((await untilPerson(other, "turn in place", p => p.rotation === 0.5, walker.id)).x, x);
});

scenario("a single input times out on clear ground while another walker continues", async office => {
  const walker = await office.join("alice", { x: -16, z: 6 });
  const other = await office.join("bob", { x: -16, z: 8 });
  walker.send("input", { x: 1, z: 0, moveSeq: 1 });
  await untilPerson(walker, "first step", p => p.x > -16);
  // Observe enough simulated distance for the 450 ms input lifetime to elapse.
  other.send("auto-move", { x: -1, z: 8 });
  await untilPerson(walker, "other person passes", p => p.x > -7, other.id);
  const { x } = walker.person()!;
  assert.ok(x > -16 && x < -12.5, String(x));
  await untilPerson(walker, "other person keeps going", p => p.x > -2, other.id);
  assert.equal(walker.person()!.x, x);
});

scenario("a wall stops repeated input before the centre of the wall", async office => {
  const walker = await office.join("alice", { x: 1.5, z: 0 });
  for (let moveSeq = 1; moveSeq <= 12; moveSeq++) {
    walker.send("input", { x: 1, z: 0, moveSeq });
    const p = await untilPerson(walker, "acknowledged step", person => person.lastMoveSeq === moveSeq);
    assert.ok(p.x < 3);
  }
  assert.ok(walker.person()!.x > 2);
});

scenario("sitting takes a real seat and standing releases it", async office => {
  const walker = await office.join("alice", { x: 0, z: 12 });
  const seatId = roomPropSeatReference("seat", 0);
  assert.equal((await journey(walker, "sit", { seatId }, "sit")).status, "arrived");
  await untilPerson(walker, "seated", p => p.sittingPropId === seatId);
  walker.send("stand", {});
  await untilPerson(walker, "standing", p => !p.sittingPropId);
});

scenario("travel reaches a chosen place and then stops beside a person", async office => {
  const alice = await office.join("alice", { x: -12, z: 6 });
  const bob = await office.join("bob", { x: 0, z: 6 });
  assert.equal((await journey(alice, "auto-move", { x: -7, z: 6 }, "place")).status, "arrived");
  await untilPerson(alice, "at the mark", p => Math.hypot(p.x + 7, p.z - 6) < 0.3);
  const result = await journey(alice, "auto-move-to-player", { targetSessionId: bob.id }, "person");
  assert.deepEqual([result.status, result.name], ["arrived", "bob"]);
  const beside = await untilPerson(alice, "beside Bob", p => Math.hypot(p.x, p.z - 6) < 2.5);
  assert.ok(Math.hypot(beside.x, beside.z - 6) >= 1);
});

scenario("enter, drive, park and step out of a vehicle", async office => {
  const alice = await office.join("alice", { x: -2.5, z: -10 });
  alice.send("vehicle-interact", { propId: "car" });
  const status = await alice.message<{ status: string; vehicleId: string }>("vehicle-interact-status");
  assert.equal(status.status, "entered");
  assert.ok(status.vehicleId);
  await untilPerson(alice, "mounted", p => p.vehicleId === status.vehicleId && p.vehiclePropId === "car");
  alice.send("input", { x: -1, z: 0 });
  await untilPerson(alice, "driving", p => p.x < -3 && p.vehiclePropX === p.x);
  alice.send("input", { x: 0, z: 0 });
  alice.send("vehicle", "");
  await alice.message("vehicle-exited");
  const parked = await untilPerson(alice, "on foot", p => !p.vehicleId);
  assert.equal(parked.vehiclePropId, "car");
  assert.ok(parked.vehiclePropX < -3);
});

async function changeAccess(line: Connection, snapshot: PrivateZoneAccessSnapshot, action: string, extra = {}) {
  line.send("private-zone-command", { action, requestId: action, zoneId: snapshot.zoneId, expectedRevision: snapshot.revision, ...extra });
  const answer = await line.message<PrivateZoneResult>("private-zone-result", result => result.requestId === action);
  assert.equal(answer.ok, true, answer.error);
}

scenario("a locked meeting bars travel until the guest knocks and is admitted", async office => {
  const host = await office.join("alice", { x: 12, z: 0 });
  const guest = await office.join("bob", { x: 8, z: 18 });
  host.send("private-zone-access-request", { zoneId: "studio", requestId: "read" });
  const room = await host.message<PrivateZoneAccessSnapshot>("private-zone-access", m => m.capabilities.lock);
  await changeAccess(host, room, "lock");
  await guest.message<{ zoneIds: string[] }>("zone-locks", m => m.zoneIds.includes("studio"));
  // The guest walks to the door while the host's first command cools down.
  assert.equal((await journey(guest, "auto-move", { x: 8, z: 0 }, "door")).status, "arrived");
  const denied = await journey(guest, "auto-move", { x: 11, z: 0 }, "barred");
  assert.deepEqual([denied.status, denied.reason], ["unreachable", "locked"]);
  guest.send("private-zone-access-request", { zoneId: "studio", requestId: "ask" });
  const blocked = await guest.message<PrivateZoneAccessSnapshot>("private-zone-access", m => m.capabilities.knock);
  assert.equal(blocked.access, "blocked");
  await changeAccess(guest, blocked, "knock");
  const request = await host.message<PrivateZoneAccessSnapshot>("private-zone-access", m => m.pendingKnocks.length === 1);
  assert.equal(request.pendingKnocks[0]!.sessionId, guest.id);
  await changeAccess(host, request, "admit", { knockId: request.pendingKnocks[0]!.id });
  await guest.message<PrivateZoneAccessSnapshot>("private-zone-access", m => m.access === "admitted");
  assert.equal((await journey(guest, "auto-move", { x: 11, z: 0 }, "enter")).status, "arrived");
  const inside = await guest.message<ConversationSnapshot>("conversation-snapshot", m => m.conversation?.kind === "meeting");
  assert.ok(inside.admissionLeaseId);
  assert.equal(inside.conversation!.members.length, 2);
});

scenario("nearby people start a conversation and walking away ends it", async office => {
  const alice = await office.join("alice", { x: -13, z: 10 });
  const bob = await office.join("bob", { x: -12, z: 10 });
  const initial = await alice.message<ConversationSnapshot>("conversation-snapshot", m => m.conversation?.kind === "proximity");
  assert.deepEqual(initial.conversation!.members.map(member => member.username).sort(), ["alice", "bob"]);
  bob.send("auto-move", { x: 13, z: 10 });
  await alice.message<ConversationSnapshot>("conversation-snapshot", m => m.revision > initial.revision && m.conversation === null);
  assert.equal(alice.person(bob.id)?.presence, "online");
});

scenario("office chat and reaction reach another connected person", async office => {
  const alice = await office.join("alice");
  const bob = await office.join("bob");
  alice.send("chat", { scope: "office", text: "hello" });
  const chat = await bob.message<{ text: string; senderUsername: string }>("chat-message");
  assert.deepEqual([chat.text, chat.senderUsername], ["hello", "alice"]);
  alice.send("reaction", { emoji: "👍" });
  assert.deepEqual(await bob.message("reaction"), { sessionId: alice.id, emoji: "👍" });
});

scenario("a dropped connection returns to its place and can move again", async office => {
  const alice = await office.join("alice", { x: -6, z: 3 });
  const bob = await office.join("bob", { x: -8, z: 3 });
  await alice.dropAndReturn();
  alice.send("input", { x: 0, z: 1, moveSeq: 7 });
  const returned = await untilPerson(bob, "same session resumes walking", p => p.presence === "online" && p.z > 3, alice.id);
  assert.equal(returned.x, -6);
});

scenario("membership removal closes the connection and prevents re-entry", async office => {
  const alice = await office.join("alice");
  await office.removeMember("alice");
  assert.equal((await alice.closed()).code, 4012);
  await assert.rejects(office.join("alice"), { code: 403 });
});

scenario("a changed map reaches a person inside and moves them clear of a new wall", async office => {
  const alice = await office.join("alice", { x: -3, z: 0 });
  const { worldVersion } = alice.person()!;
  await office.addWall();
  const update = await alice.message<{ configVersion: number; config: { layout: { walls: unknown[] } } }>("office-map", m => m.configVersion === 2);
  assert.equal(update.config.layout.walls.length, 2);
  await untilPerson(alice, "clear of the wall", p => p.worldVersion > worldVersion && Math.abs(p.x + 3) > 0.3);
});
