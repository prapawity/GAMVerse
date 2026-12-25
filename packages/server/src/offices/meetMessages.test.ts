import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { MEET_WORDS, type MeetNotice, MeetOffer, MeetOfferSnapshot, RoomLayoutZone } from "@gammyverse/shared";
import { MeetMessages, type MeetState } from "./meetMessages.js";
import type { JourneyAim, JourneyOptions } from "./journeys.js";
import type { MeetParticipant } from "./meetRules.js";
const OFFICE_ID = "office-1";
const FROM_ID = "alice-session";
const TO_ID = "bob-session";
const NOW_MS = 100_000;
const CREATE = { requestId: "create-1", kind: "meet" as const, targetSessionId: TO_ID };
function fixture() {
  let nowMs = NOW_MS;
  let counter = 0;
  let roleCalls = 0;
  let authorize: () => Promise<string | null> = async () => "user";
  const people = new Map<string, MeetParticipant>();
  for (const [username, x] of [["alice", -6], ["bob", 6], ["eve", 10]] as const) people.set(`${username}-session`, { username, displayName: username, sessionId: `${username}-session`, x, z: 0, active: true, presence: "online", status: "available" });
  const zones: RoomLayoutZone[] = [{ id: "meeting-1", kind: "meeting", name: "Meeting 1", x: 0, z: 8, width: 10, depth: 10, color: "#fff" }, { id: "meeting-2", kind: "meeting", name: "Meeting 2", x: 0, z: 28, width: 10, depth: 10, color: "#fff" }];
  const locked = new Set<string>();
  const walks: Array<{ sessionId: string; aim: JourneyAim; options: JourneyOptions }> = [];
  const events: Array<{ sessionId: string; event: string; payload: unknown }> = [];
  const state: MeetState = {
    participant: id => people.get(id), participants: () => [...people.values()], place: () => ({ zones, lockedZoneIds: locked, mayEnter: (_id, zoneId) => !locked.has(zoneId) }),
    walk: (sessionId, aim, options) => { walks.push({ sessionId, aim, options }); }, canReachRoom: async () => true, lockForMeeting: zoneId => { locked.add(zoneId); },
    send: (sessionId, event, payload) => { events.push({ sessionId, event, payload: structuredClone(payload) }); },
  };
  const messages = new MeetMessages(OFFICE_ID, "incarnation-1", state, { nowMs: () => nowMs, id: () => `offer-${++counter}`, role: async () => { roleCalls += 1; return authorize(); } });
  const offers = () => messages.requests.visible(FROM_ID);
  const offer = () => offers()[0]!;
  const action = (actionName: "accept" | "decline" | "cancel", sessionId = TO_ID, selected: MeetOffer = offer()) => messages.action({ sessionId }, { requestId: `action-${actionName}`, offerId: selected.id, expectedRevision: 1, action: actionName });
  const notices = (sessionId: string) => events.filter(event => event.event === "meet-notice" && event.sessionId === sessionId).map(event => (event.payload as MeetNotice).kind);
  const errors = () => events.filter(event => event.event === "meet-error").map(event => [event.sessionId, (event.payload as { error: string }).error]);
  return { messages, people, zones, locked, walks, events, notices, errors, offers, offer, action, roles: () => roleCalls, authorize: (next: typeof authorize) => { authorize = next; }, reach: (read: MeetState["canReachRoom"]) => { state.canReachRoom = read; }, advance: (elapsedMs: number) => { nowMs += elapsedMs; } };
}
test("creation is party-only, correlated and idempotent; accepted replay commits only once", async () => {
  const f = fixture();
  await f.messages.create({ sessionId: FROM_ID }, CREATE);
  assert.deepEqual(new Set(f.events.map(event => event.sessionId)), new Set([FROM_ID, TO_ID]));
  const ack = [...f.events].reverse().find(event => (event.payload as MeetOfferSnapshot).requestId === CREATE.requestId);
  assert.ok(ack);
  const beforeRoles = f.roles();
  await f.messages.create({ sessionId: FROM_ID }, CREATE);
  assert.equal(f.offers().length, 1); assert.equal(f.roles(), beforeRoles);
  await f.action("accept"); await f.action("accept");
  assert.equal(f.offer().state, "accepted");
  assert.deepEqual(f.walks.map(({ sessionId, aim }) => ({ sessionId, aim })), [FROM_ID, TO_ID].map(sessionId => ({ sessionId, aim: { kind: "room", zoneId: "meeting-1" } })));
  assert.deepEqual([...f.locked], ["meeting-1"], "the room is kept for these two");
});
test("third party and wrong party actions are denied before membership work", async () => {
  const f = fixture(); await f.messages.create({ sessionId: FROM_ID }, CREATE);
  const beforeRoles = f.roles();
  await f.action("accept", "eve-session"); await f.action("cancel", TO_ID); await f.action("decline", FROM_ID);
  assert.equal(f.roles(), beforeRoles); assert.equal(f.offer().state, "pending"); assert.deepEqual(f.walks, []);
  assert.equal(f.events.filter(event => event.event === "meet-error").length, 3);
});
test("cancel, decline, expiry and departure are terminal and cannot be accepted", async () => {
  for (const ending of ["cancel", "decline", "expire", "drop"] as const) {
    const f = fixture(); await f.messages.create({ sessionId: FROM_ID }, CREATE);
    if (ending === "cancel") await f.action("cancel", FROM_ID);
    if (ending === "decline") await f.action("decline");
    if (ending === "expire") { f.advance(30_000); f.messages.expire(); }
    if (ending === "drop") f.messages.removeSession(FROM_ID);
    await f.action("accept"); assert.deepEqual(f.walks, [], ending);
    assert.notEqual(f.offer().state, "pending", ending);
  }
});
test("new intent, expiry and cancellation during authorization cannot overwrite a newer route", async () => {
  for (const interruption of ["intent", "expiry", "cancel", "status", "drop"] as const) {
    const f = fixture(); await f.messages.create({ sessionId: FROM_ID }, CREATE);
    let release!: () => void;
    const membership = new Promise<string>(resolve => { release = () => resolve("user"); });
    f.authorize(() => membership);
    const accepting = f.action("accept");
    if (interruption === "intent") f.messages.intentChanged(TO_ID);
    if (interruption === "expiry") f.advance(30_000);
    if (interruption === "cancel") await f.action("cancel", FROM_ID);
    if (interruption === "status") f.people.get(TO_ID)!.status = "away";
    if (interruption === "drop") { f.people.delete(TO_ID); f.messages.removeSession(TO_ID); }
    release(); await accepting;
    assert.deepEqual(f.walks, [], interruption); assert.notEqual(f.offer().state, "accepted", interruption);
  }
});
test("fresh membership denial and a room without a way for both never move only one of them", async () => {
  for (const kind of ["meet", "join-me"] as const) {
    const denied = fixture(); await denied.messages.create({ sessionId: FROM_ID }, { ...CREATE, kind });
    denied.authorize(async () => null); await denied.action("accept");
    assert.deepEqual(denied.walks, [], kind); assert.equal(denied.offer().state, "unavailable", kind);
  }
  const blocked = fixture(); await blocked.messages.create({ sessionId: FROM_ID }, CREATE);
  blocked.reach(async () => false);
  await blocked.action("accept"); assert.deepEqual(blocked.walks, []); assert.equal(blocked.offer().state, "unavailable");
  assert.deepEqual(blocked.errors(), [[TO_ID, "There is no free meeting room right now. You can ask bob to come to you."]]);
});
test("outgoing limit and create rate reject before additional asynchronous membership calls", async () => {
  const f = fixture();
  let release!: () => void;
  const membership = new Promise<string>(resolve => { release = () => resolve("user"); });
  f.authorize(() => membership);
  const first = f.messages.create({ sessionId: FROM_ID }, CREATE);
  await f.messages.create({ sessionId: FROM_ID }, { ...CREATE, requestId: "second" });
  assert.equal(f.roles(), 2);
  release(); await first;
  f.advance(1000);
  await f.messages.create({ sessionId: FROM_ID }, { ...CREATE, requestId: "third" });
  assert.equal(f.roles(), 2); assert.equal(f.offers().length, 1);
});


test("availability transition terminates offers once and suppresses later acceptance", async () => {
  const f = fixture(); await f.messages.create({ sessionId: FROM_ID }, CREATE);
  f.people.get(TO_ID)!.status = "do-not-disturb";
  f.messages.enforceAvailability();
  const revision = f.messages.requests.revision;
  f.messages.enforceAvailability();
  assert.equal(f.messages.requests.revision, revision);
  assert.equal(f.offer().state, "unavailable");
  await f.action("accept"); assert.deepEqual(f.walks, []);
});

test("unavailable participant at accept immediately publishes the terminal offer to both parties", async () => {
  const f = fixture(); await f.messages.create({ sessionId: FROM_ID }, CREATE);
  f.events.length = 0;
  f.people.get(TO_ID)!.status = "away";
  await f.action("accept");
  const snapshots = f.events.filter(event => event.event === "meet-offers");
  assert.deepEqual(new Set(snapshots.map(event => event.sessionId)), new Set([FROM_ID, TO_ID]));
  assert.ok(snapshots.every(event => (event.payload as MeetOfferSnapshot).offers[0]?.state === "unavailable"));
});

test("the next room is taken when the nearest cannot be reached or was taken during the search", async () => {
  for (const change of ["no way", "somebody in it", "locked"] as const) {
    const f = fixture(); await f.messages.create({ sessionId: FROM_ID }, CREATE);
    f.reach(async (_ids, zoneId) => {
      if (zoneId !== "meeting-1") return true;
      if (change === "somebody in it") Object.assign(f.people.get("eve-session")!, { x: 0, z: 8 });
      if (change === "locked") f.locked.add("meeting-1");
      return change !== "no way";
    });
    await f.action("accept");
    assert.deepEqual(f.walks.map(walk => walk.aim), [{ kind: "room", zoneId: "meeting-2" }, { kind: "room", zoneId: "meeting-2" }], change);
  }
});

test("a membership check that fails refuses, but does not say that somebody is no member", async () => {
  const log = mock.method(console, "error", () => {});
  const f = fixture();
  f.authorize(async () => { throw new Error("timeout exceeded when trying to connect"); });
  await f.messages.create({ sessionId: FROM_ID }, CREATE);
  assert.deepEqual(f.errors(), [[FROM_ID, MEET_WORDS.problems.failed]]); assert.deepEqual(f.offers(), []);
  f.authorize(async () => null);
  f.advance(1_000);
  await f.messages.create({ sessionId: FROM_ID }, { ...CREATE, requestId: "create-2" });
  assert.deepEqual(f.errors().at(-1), [FROM_ID, MEET_WORDS.problems["no-membership"]]);
  f.authorize(async () => "user");
  f.advance(1_000);
  await f.messages.create({ sessionId: FROM_ID }, { ...CREATE, requestId: "create-3" });
  f.authorize(async () => { throw new Error("timeout exceeded when trying to connect"); });
  await f.action("accept");
  assert.deepEqual(f.errors().at(-1), [TO_ID, MEET_WORDS.problems.failed]); assert.deepEqual(f.walks, []);
  log.mock.restore();
});

test("membership is checked again after the search for a room", async () => {
  const f = fixture(); await f.messages.create({ sessionId: FROM_ID }, CREATE);
  let roleCalls = 0;
  f.authorize(async () => ++roleCalls > 2 ? null : "user");
  await f.action("accept");
  assert.equal(roleCalls, 4);
  assert.deepEqual(f.walks, []); assert.deepEqual([...f.locked], []); assert.equal(f.offer().state, "unavailable");
});

test("ask to come: only the called person walks, to the caller, and the caller hears how it goes", async () => {
  for (const [outcome, heard] of [["arrived", "here"], ["cancelled", "stopped"], ["replaced", "stopped"], ["no-way", "no-way"], ["no-space", "no-way"], ["locked", "locked"]] as const) {
    const f = fixture(); await f.messages.create({ sessionId: FROM_ID }, { ...CREATE, kind: "join-me" });
    await f.action("accept");
    assert.deepEqual(f.walks.map(({ sessionId, aim }) => ({ sessionId, aim })), [{ sessionId: TO_ID, aim: { kind: "person", sessionId: FROM_ID } }]);
    assert.deepEqual([...f.locked], [], "no meeting room is taken for it");
    f.walks[0]!.options.onStart!(); f.walks[0]!.options.onEnd!(outcome);
    assert.deepEqual(f.notices(FROM_ID), ["coming", heard], outcome);
    assert.deepEqual(f.notices(TO_ID), []);
  }
});

test("the caller may walk about before the answer; the called person goes to where the caller is then", async () => {
  const f = fixture(); await f.messages.create({ sessionId: FROM_ID }, { ...CREATE, kind: "join-me" });
  f.people.get(FROM_ID)!.x = -15; f.messages.intentChanged(FROM_ID);
  await f.action("accept");
  assert.equal(f.offer().state, "accepted"); assert.equal(f.walks.length, 1);
});

test("a locked room is said to both, with what else can be done", async () => {
  const lockedFirst = fixture();
  Object.assign(lockedFirst.people.get(FROM_ID)!, { x: 0, z: 8 }); lockedFirst.locked.add("meeting-1");
  await lockedFirst.messages.create({ sessionId: FROM_ID }, { ...CREATE, kind: "join-me" });
  assert.deepEqual(lockedFirst.errors(), [[FROM_ID, "Your room is locked, so bob cannot come in. Unlock it, or meet in a free room."]]);
  assert.deepEqual(lockedFirst.offers(), []);

  const lockedLater = fixture();
  Object.assign(lockedLater.people.get(FROM_ID)!, { x: 0, z: 8 });
  await lockedLater.messages.create({ sessionId: FROM_ID }, { ...CREATE, kind: "join-me" });
  lockedLater.locked.add("meeting-1");
  await lockedLater.action("accept");
  assert.deepEqual(lockedLater.errors(), [[TO_ID, "alice's room is locked. You can send a message instead."]]);
  assert.deepEqual(lockedLater.notices(FROM_ID), ["locked"]); assert.deepEqual(lockedLater.walks, []);

  const behind = fixture();
  Object.assign(behind.people.get(TO_ID)!, { x: 0, z: 8 }); behind.locked.add("meeting-1");
  await behind.messages.create({ sessionId: FROM_ID }, { ...CREATE, kind: "join-me" });
  assert.deepEqual(behind.errors(), [[FROM_ID, "bob's room is locked. You can send a message instead."]]);
});

test("whoever stops on the way to a shared meeting is not waited for in silence", async () => {
  const f = fixture(); await f.messages.create({ sessionId: FROM_ID }, CREATE); await f.action("accept");
  f.walks[0]!.options.onEnd!("cancelled"); f.walks[1]!.options.onEnd!("arrived");
  assert.deepEqual([f.notices(TO_ID), f.notices(FROM_ID)], [["stopped"], []]);
});
