import assert from "node:assert/strict";
import test, { after } from "node:test";
import { startOfficeServer } from "./officeServer.js";
import { PRIVATE_ACTION_INTERVAL_MS, roomPropSeatReference, type ConversationSnapshot, type JourneyStatus, type PrivateZoneAccessSnapshot, type PrivateZoneResult } from "@gammyverse/shared";
import { type Connection, type Office, type Person, observe } from "./connection.js";
import type { TestConnection, SocketTestConnection } from "./socketConnection.js";
import { OFFICE_MAX_MESSAGES_PER_SECOND_COUNT } from "../messageLimit.js";
import { startRustOfficeServer } from "./rustOfficeServer.js";
import { seatVehicleScenarios } from "./seatVehicleScenarios.js";
import { conversationScenarios } from "./conversationScenarios.test.js";
import { discoveryScenarios } from "./discoveryScenarios.js";
import { deskMapScenarios } from "./deskMapScenarios.js";
import { mediaScenarios } from "./mediaScenarios.js";
import { signalCases } from "./signalScenarios.js";
import { spotlightScenarios } from "./spotlightScenarios.js";
import { persistedChatCase } from "./persistedChatScenarios.js";
import { delayedChatCases } from "./delayedChatScenarios.js";
import { chatCases } from "./chatScenarios.js";

const fixture = await startOfficeServer();
const server = fixture.listeningOnLoopback ? fixture : undefined;
after(() => fixture.stop());
const rust = await startRustOfficeServer();
after(async () => { if (rust.skip === undefined) await rust.stop(); });

const SCENARIO_LIMIT_MS = 40_000;
const WALK_INPUT_INTERVAL_MS = 100;
function scenario(name: string, run: (office: Office) => Promise<void>, requiresSocket = false) {
  for (const line of ["colyseus", "office-v1"] as const) {
    if (!server && !requiresSocket) test(`${line} in memory: ${name}`, { timeout: SCENARIO_LIMIT_MS }, t => run(fixture.office(t, line)));
    test(`${line}: ${name}`, { timeout: SCENARIO_LIMIT_MS }, async t => {
      if (!server) return t.skip("Sandbox denied listen on 127.0.0.1 (EPERM)");
      await run(server.office(t, line));
    });
  }
  test(`rust: ${name}`, { timeout: SCENARIO_LIMIT_MS }, async t => {
    if (rust.skip !== undefined) return t.skip(rust.skip);
    await run(rust.office(t));
  });
}

test("rust: persisted chat interoperates with Node history, reads, threads and activity", { timeout: SCENARIO_LIMIT_MS }, async t => {
  if (rust.skip !== undefined) return t.skip(rust.skip);
  await persistedChatCase(rust.office(t));
});

test("rust: delayed chat writes respect sender and recipient lifecycle changes", { timeout: SCENARIO_LIMIT_MS }, async t => {
  if (rust.skip !== undefined) return t.skip(rust.skip);
  await delayedChatCases(rust.office(t));
});

seatVehicleScenarios(scenario);
conversationScenarios(scenario);
mediaScenarios(scenario);
chatCases(scenario);
signalCases(scenario);
spotlightScenarios(scenario);
discoveryScenarios(scenario);
deskMapScenarios(scenario);

scenario("booking notices follow only the named member through return and takeover", async office => {
  const member = await office.join("booked");
  const other = await office.join("bystander");
  await office.notifyBookings("booked");
  assert.deepEqual(await member.message("booking-notices"), {});
  await member.dropAndReturn();
  await office.notifyBookings("booked", true);
  assert.deepEqual(await member.message("booking-notices"), {});
  const replacement = await office.join("booked");
  assert.equal((await member.closed()).code, 4011);
  await office.notifyBookings("booked");
  assert.deepEqual(await replacement.message("booking-notices"), {});
  await office.removeMember("booked");
  assert.equal((await replacement.closed()).code, 4012);
  await office.notifyBookings("booked");
  await office.notifyBookings("bystander");
  assert.deepEqual(await other.message("booking-notices"), {});
  assert.equal(other.receivedEvents().filter(name => name === "booking-notices").length, 1);
});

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

scenario("doubleClick reaches the end of an equal route before ordinary auto-move", async office => {
  const ordinary = await office.join("ordinary_rider", { x: -18, z: 6 });
  const fast = await office.join("fast_rider", { x: -18, z: 8 });
  // Give the ordinary rider a head start. Compare distances on the same room clock.
  ordinary.send("auto-move", { x: 6, z: 6, requestId: "ordinary" });
  await untilPerson(fast, "ordinary rider is moving", p => p.x > -18, ordinary.id);
  const result = await journey(fast, "auto-move", { x: 6, z: 8, doubleClick: true }, "fast");
  assert.equal(result.status, "arrived");
  await untilPerson(fast, "double-click rider at the finish", p => Math.abs(p.x - 6) < 0.1);
  assert.ok(fast.person(ordinary.id)!.x < 0, "ordinary rider still has at least a quarter of the route left");
  const finish = await ordinary.message<JourneyStatus>("auto-move-status", m => m.requestId === "ordinary" && m.status !== "started");
  assert.equal(finish.status, "arrived");
});

scenario("a key press cancels travel and its route cannot resume after the input times out", async office => {
  const walker = await office.join("key_walker", { x: -20, z: 6 });
  const witness = await office.join("key_witness", { x: -20, z: 8 });
  walker.send("auto-move", { x: 0, z: 6, requestId: "key-cancel" });
  const started = await walker.message<JourneyStatus>("auto-move-status", m => m.requestId === "key-cancel" && m.status === "started");
  assert.deepEqual([started.aim, started.lastMoveSeq], ["place", 0]);
  await untilPerson(witness, "journey has begun", p => p.x > -19, walker.id);
  walker.send("input", { x: 0, z: 1, moveSeq: 1 });
  const cancelled = await walker.message<JourneyStatus>("auto-move-status", m => m.requestId === "key-cancel" && m.status === "cancelled");
  assert.equal(cancelled.aim, "place");
  const manual = await untilPerson(witness, "manual key replaces the route", p => p.lastMoveSeq === 1 && p.z > 6, walker.id);
  const routeStoppedX = manual.x;
  // Another complete journey gives the 450 ms manual input lifetime time to elapse.
  assert.equal((await journey(witness, "auto-move", { x: -5, z: 8 }, "cancel-clock")).status, "arrived");
  const stopped = { x: walker.person()!.x, z: walker.person()!.z };
  assert.equal(stopped.x, routeStoppedX);
  assert.ok(stopped.z > 6 && stopped.z < 9.5);
  assert.equal((await journey(witness, "auto-move", { x: -20, z: 8 }, "cancel-clock-back")).status, "arrived");
  assert.deepEqual([walker.person()!.x, walker.person()!.z], [stopped.x, stopped.z]);
});

async function walkEastTo(line: Connection, x: number) {
  let moveSeq = 1;
  const press = () => line.send("input", { x: 1, z: 0, moveSeq: moveSeq++ });
  press();
  const timer = setInterval(press, WALK_INPUT_INTERVAL_MS);
  try { await untilPerson(line, "leader walks east", person => person.x >= x); }
  finally {
    clearInterval(timer);
    line.send("input", { x: 0, z: 0, moveSeq: moveSeq++ });
  }
  return untilPerson(line, "leader releases the key", person => person.lastMoveSeq === moveSeq - 1);
}

scenario("following approaches a person and continues when that person walks", async office => {
  const follower = await office.join("walking_follower", { x: -16, z: 6 });
  const target = await office.join("walking_leader", { x: -9, z: 6 });
  follower.send("follow-player", { targetSessionId: target.id });
  assert.deepEqual(await follower.message("follow-status"), {
    status: "started", targetSessionId: target.id, targetName: "walking_leader",
  });
  assert.deepEqual(await target.message("follow-alert"), { followerSessionId: follower.id, followerName: "walking_follower" });
  await untilPerson(follower, "approach the stationary leader", p => p.x > -12);
  const leader = await walkEastTo(target, -2);
  const beside = await untilPerson(target, "follow the walking leader", p => Math.hypot(p.x - leader.x, p.z - leader.z) < 3, follower.id);
  assert.ok(beside.x > -5, "the follower must leave the original approach point");
  assert.ok(Math.hypot(beside.x - leader.x, beside.z - leader.z) >= 0.9);
});

scenario("stopping following ends both notifications and later leader movement cannot resume it", async office => {
  const follower = await office.join("stopping_follower", { x: -12, z: 6 });
  const target = await office.join("stopping_leader", { x: -10, z: 6 });
  follower.send("follow-player", { targetSessionId: target.id });
  await follower.message<{ status: string }>("follow-status", m => m.status === "started");
  await target.message("follow-alert");
  follower.send("follow-stop", {});
  assert.deepEqual(await follower.message<{ status: string }>("follow-status", m => m.status === "stopped"), {
    status: "stopped", targetSessionId: target.id,
  });
  assert.deepEqual(await target.message("follow-ended"), { followerSessionId: follower.id, reason: "stopped" });
  const stopped = { x: follower.person()!.x, z: follower.person()!.z };
  await walkEastTo(target, -2);
  assert.deepEqual({ x: follower.person()!.x, z: follower.person()!.z }, stopped);
});

scenario("the followed person can cancel following and receives the ending notification", async office => {
  const follower = await office.join("cancelled_follower", { x: -12, z: 6 });
  const target = await office.join("cancelling_leader", { x: -10, z: 6 });
  follower.send("follow-player", { targetSessionId: target.id });
  await follower.message<{ status: string }>("follow-status", m => m.status === "started");
  await target.message("follow-alert");
  target.send("follow-cancel", { followerSessionId: follower.id });
  assert.deepEqual(await follower.message<{ status: string }>("follow-status", m => m.status === "cancelled"), {
    status: "cancelled", targetSessionId: target.id,
  });
  assert.deepEqual(await target.message("follow-ended"), { followerSessionId: follower.id, reason: "cancelled" });
  const stopped = { x: follower.person()!.x, z: follower.person()!.z };
  await walkEastTo(target, -2);
  assert.deepEqual({ x: follower.person()!.x, z: follower.person()!.z }, stopped);
});

scenario("an outside travel destination is refused with a correlated reason and leaves the person still", async office => {
  const walker = await office.join("refused_walker", { x: -12, z: 6 });
  const witness = await office.join("refusal_witness", { x: -16, z: 8 });
  const refused = await journey(walker, "auto-move", { x: 100, z: 6 }, "outside");
  assert.deepEqual(refused, { status: "unreachable", aim: "place", reason: "outside", requestId: "outside" });
  assert.equal((await journey(witness, "auto-move", { x: -1, z: 8 }, "refusal-clock")).status, "arrived");
  assert.deepEqual([walker.person()!.x, walker.person()!.z], [-12, 6]);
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

scenario("a locked meeting bars travel until admission and still requires consent after voice revocation", async office => {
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
  const cooldown = new Promise(resolve => setTimeout(resolve, PRIVATE_ACTION_INTERVAL_MS));
  const admitted = await host.message<PrivateZoneAccessSnapshot>("private-zone-access", m => m.revocableGuests.some(g => g.sessionId === guest.id));
  await guest.message<PrivateZoneAccessSnapshot>("private-zone-access", m => m.access === "admitted");
  assert.equal((await journey(guest, "auto-move", { x: 11, z: 0 }, "enter")).status, "arrived");
  const inside = await guest.message<ConversationSnapshot>("conversation-snapshot", m => m.conversation?.kind === "meeting");
  assert.ok(inside.admissionLeaseId);
  assert.equal(inside.conversation!.members.length, 2);
  const occupied = await host.message<PrivateZoneAccessSnapshot>("private-zone-access", m => m.revision > admitted.revision);
  await cooldown;
  await changeAccess(host, occupied, "revoke", { targetSessionId: guest.id });
  await guest.message<ConversationSnapshot>("conversation-snapshot", m => m.revision > inside.revision && m.conversation === null);
  host.send("chat", { scope: "nearby", text: "inside only" });
  assert.equal((await host.message<{ text: string }>("chat-message")).text, "inside only");
  // A revoked guest is still physically inside. The first message they
  // receive must be the public one sent after the private delivery.
  guest.send("chat", { scope: "office", text: "still here" });
  assert.equal((await guest.message<{ text: string }>("chat-message")).text, "still here");
  const recording = { zoneId: "studio", requestId: "recording-request-0001" };
  host.send("meeting-recording-control", { ...recording, action: "request" });
  await guest.message("meeting-recording-consent-request");
  guest.send("meeting-recording-control", { ...recording, action: "consent", accepted: false });
  await host.message<{ status: string }>("meeting-recording-state", m => m.status === "declined");
  assert.equal((await journey(host, "auto-move", { x: 8.8, z: 0 }, "step-out")).status, "arrived");
  await guest.message<{ direction: string; displayName: string }>("room-presence", m => m.direction === "exit" && m.displayName === "alice");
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

scenario("a bystander receives office chat but never another person's direct message", async office => {
  const sender = await office.join("writer");
  const recipient = await office.join("reader");
  const bystander = await office.join("other");
  sender.send("chat", { scope: "dm", text: "private", targetUsername: "reader" });
  assert.equal((await recipient.message<{ text: string }>("chat-message")).text, "private");
  // WebSockets preserve order. A leaked DM would precede the public message in this inbox.
  recipient.send("chat", { scope: "office", text: "public" });
  assert.equal((await bystander.message<{ text: string }>("chat-message")).text, "public");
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

// Distinct accounts keep both runs under the real 30-joins-per-account limit.
scenario("wrong Origin and missing sign-in cookie are refused before joining", async office => {
  await assert.rejects(office.join("ann", undefined, false, { origin: "https://untrusted.invalid" }), { code: 403 });
  await assert.rejects(office.join("ann", undefined, false, { noCookie: true }), { code: 401 });
});

scenario("a stale return ticket is refused without replacing the live session", async office => {
  const alice = await office.join("ann", { x: -8, z: 3 }) as TestConnection;
  await assert.rejects(alice.staleReturn(), error => {
    const code = (error as { code?: number }).code;
    return code === 410 || code === 524;
  });
  alice.send("input", { x: 0, z: 1, moveSeq: 93 });
  await untilPerson(alice, "original session still moves", p => p.lastMoveSeq === 93 && p.z > 3);
});

scenario("oversized frames close only their sender and another person can still move", async office => {
  const alice = await office.join("ann") as TestConnection;
  const bob = await office.join("bill", { x: -8, z: 3 });
  alice.raw(new Uint8Array(128 * 1024));
  assert.equal((await alice.closed()).code, 1009);
  bob.send("input", { x: 0, z: 1, moveSeq: 94 });
  await untilPerson(bob, "healthy line survives oversized frame", p => p.lastMoveSeq === 94 && p.z > 3);
}, true);

scenario("flooding closes only the sender and leaves the room usable", async office => {
  const alice = await office.join("ann");
  const bob = await office.join("bill", { x: -8, z: 3 });
  for (let index = 0; index < OFFICE_MAX_MESSAGES_PER_SECOND_COUNT + 50; index++) {
    alice.send("input", { x: 0, z: 0, moveSeq: index + 1 });
  }
  assert.equal((await alice.closed()).code, 4002);
  bob.send("input", { x: 0, z: 1, moveSeq: 95 });
  await untilPerson(bob, "healthy line survives flood", p => p.lastMoveSeq === 95 && p.z > 3);
});

scenario("a receiver that stops reading is dropped while another person keeps moving", async office => {
  const alice = await office.join("ann") as TestConnection;
  const bob = await office.join("bill", { x: -8, z: 3 });
  alice.pauseReading();
  try {
    // The fixture shortens the transport heartbeat to 250 ms. Pausing reads also prevents automatic pong replies.
    await new Promise(resolve => setTimeout(resolve, 1_250));
  } finally { alice.resumeReading(); }
  assert.equal((await alice.closed()).code, 1006);
  bob.send("input", { x: 0, z: 1, moveSeq: 96 });
  await untilPerson(bob, "healthy line survives stuck receiver", p => p.lastMoveSeq === 96 && p.z > 3);
}, true);

function transportScenario(name: string, run: (office: Office) => Promise<void>, line: "colyseus" | "office-v1" = "office-v1") {
  if (!server) test(`in memory: ${name}`, { timeout: SCENARIO_LIMIT_MS }, t => run(fixture.office(t, line)));
  test(name, { timeout: SCENARIO_LIMIT_MS }, async t => {
    if (!server) return t.skip("Sandbox denied listen on 127.0.0.1 (EPERM)");
    await run(server.office(t, line));
  });
  test(`rust: ${name}`, { timeout: SCENARIO_LIMIT_MS }, async t => {
    if (line === "colyseus" || name === "different lines in one office see movement, conversation and chat") return t.skip("requires Colyseus transport");
    if (rust.skip !== undefined) return t.skip(rust.skip);
    await run(rust.office(t));
  });
}

transportScenario("different lines in one office see movement, conversation and chat", async office => {
  const alice = await office.join("ann", { x: -13, z: 10 }, false, { line: "colyseus" });
  const bob = await office.join("bill", { x: -12, z: 10 }, false, { line: "office-v1" });
  const conversation = await alice.message<ConversationSnapshot>("conversation-snapshot", m => m.conversation?.kind === "proximity");
  assert.deepEqual(conversation.conversation!.members.map(member => member.username).sort(), ["ann", "bill"]);
  await bob.message<ConversationSnapshot>("conversation-snapshot", m => m.conversation?.id === conversation.conversation!.id);
  alice.send("input", { x: 0, z: 1, moveSeq: 97 });
  await untilPerson(bob, "new line sees old line walking", p => p.z > 10, alice.id);
  bob.send("input", { x: 0, z: 1, moveSeq: 98 });
  await untilPerson(alice, "old line sees new line walking", p => p.z > 10, bob.id);
  alice.send("chat", { scope: "office", text: "from old" });
  assert.equal((await bob.message<{ text: string }>("chat-message")).text, "from old");
  bob.send("chat", { scope: "office", text: "from new" });
  assert.equal((await alice.message<{ text: string }>("chat-message", m => m.text === "from new")).text, "from new");
});

transportScenario("office-v1 rejects malformed binary frames without affecting another member", async office => {
  const alice = await office.join("ann") as TestConnection;
  const bob = await office.join("bill", { x: -8, z: 3 });
  alice.raw(new Uint8Array([255, 0, 0]));
  assert.equal((await alice.closed()).code, 1002);
  bob.send("input", { x: 0, z: 1, moveSeq: 99 });
  await untilPerson(bob, "healthy line survives malformed frame", p => p.lastMoveSeq === 99 && p.z > 3);
});


transportScenario("colyseus ignores an unknown opcode and keeps valid messages working", async office => {
  const alice = await office.join("ann", { x: -8, z: 3 }) as TestConnection;
  const bob = await office.join("bill");
  alice.raw(new Uint8Array([255, 0, 0]));
  alice.send("input", { x: 0, z: 1, moveSeq: 100 });
  await untilPerson(bob, "valid input still works after unknown opcode", p => p.lastMoveSeq === 100 && p.z > 3, alice.id);
}, "colyseus");

transportScenario("office-v1 rejects a valid ticket with another sign-in cookie", async office => {
  const alice = await office.join("ann", { x: -8, z: 3 }) as SocketTestConnection;
  await assert.rejects(alice.wrongCookieReturn(), { code: 410 });
  alice.send("input", { x: 0, z: 1, moveSeq: 101 });
  await untilPerson(alice, "failed ticket theft leaves owner able to return", p => p.lastMoveSeq === 101 && p.z > 3);
});

transportScenario("office-v1 rotates a used return ticket and refuses its reuse", async office => {
  const alice = await office.join("ann", { x: -8, z: 3 }) as SocketTestConnection;
  const id = alice.id;
  await assert.rejects(alice.reuseReturnTicket(), { code: 410 });
  assert.equal(alice.id, id);
  alice.send("input", { x: 0, z: 1, moveSeq: 102 });
  await untilPerson(alice, "current return ticket remains active", p => p.lastMoveSeq === 102 && p.z > 3);
});

test("rust: a new room publishes its first public list without invalid snapshot logs", { timeout: SCENARIO_LIMIT_MS }, async t => {
  if (rust.skip !== undefined) return t.skip(rust.skip);
  const office = rust.office(t);
  const first = await office.join("startup_public_reader");
  first.send("public-conversations-request", {});
  await first.message("public-conversations");
  assert.doesNotMatch(office.diagnostics(), /office\.snapshot\.invalid/);
});

test("rust: SIGTERM drains leave activity for every room before exiting", { timeout: SCENARIO_LIMIT_MS }, async t => {
  // Use a separate process so shutdown cannot affect any other contract scenario.
  const stopping = await startRustOfficeServer();
  if (stopping.skip !== undefined) return t.skip(stopping.skip);
  t.after(() => stopping.stop());
  const offices = [stopping.office(t), stopping.office(t)];
  const people = [];
  for (const office of offices) {
    for (const username of ["shutdown_alice", "shutdown_bob"]) {
      const connection = await office.join(username);
      assert.equal((await office.activity(username)).includes("office.leave"), false);
      people.push({ office, username, connection });
    }
  }
  const result = await stopping.terminate();
  assert.equal(result.signal, null, result.diagnostics);
  assert.equal(result.code, 0, result.diagnostics);
  assert.doesNotMatch(result.diagnostics, /office\.activity\.failed|service\.stop\.forced/);
  for (const { office, username, connection } of people) {
    assert.equal((await connection.closed()).code, 4001);
    assert.deepEqual(await office.activity(username), ["office.join", "office.leave"]);
  }
});
