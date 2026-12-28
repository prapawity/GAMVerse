import assert from "node:assert/strict";
import test from "node:test";
import { PlayerState, type JourneyStatus, type Position, type RoomLayoutZone } from "@gammyverse/shared";
import { Journeys, type JourneyOutcome, type JourneyRoom } from "./journeys.js";
import type { RouteSearchResult } from "./routeSearchProtocol.js";

const ROOM: RoomLayoutZone = { id: "room", kind: "meeting", name: "Room", x: 20, z: 0, width: 8, depth: 8, color: "#ffffff" };
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);
const settle = () => new Promise<void>(resolve => setImmediate(resolve));

test("a newer status cancels a pending restroom lookup and denied candidates never search", async () => {
  const restroom = { ...ROOM, kind: "restroom" as const };
  let finish!: (result: RouteSearchResult) => void;
  const f = office(undefined, { zones: () => [restroom], search: () => new Promise(resolve => { finish = resolve; }) });
  f.people.get("ann")!.status = "toilet";
  f.journeys.start("ann", { kind: "restroom" });
  assert.equal(f.journeys.cancelRestroom("ann"), true);
  finish({ points: [{ x: 20, z: 0 }], destination: { x: 20, z: 0 } });
  await settle();
  assert.equal(f.walks.has("ann"), false);
  assert.deepEqual(f.statuses("ann").map(status => status.status), ["cancelled"]);
  const denied = office(undefined, { zones: () => [restroom], mayEnter: () => false });
  denied.people.get("ann")!.status = "toilet";
  denied.journeys.start("ann", { kind: "restroom" });
  assert.equal(denied.calls.searches, 0);
  assert.equal(denied.statuses("ann").at(-1)?.reason, "locked");
});

/** An office without furniture in which every search ends where `answer` says. */
function office(answer: () => RouteSearchResult | null = () => ({ points: [{ x: 5, z: 0 }], destination: { x: 5, z: 0 } }), rules: Partial<JourneyRoom> = {}) {
  const people = new Map<string, PlayerState>(), sent: Array<[string, JourneyStatus]> = [], walks = new Map<string, Position[]>();
  let nowMs = 0;
  const calls = { searches: 0, checks: 0 };
  for (const id of ["ann", "bob", "cid"]) { const player = new PlayerState(); Object.assign(player, { username: id, displayName: id, x: people.size * 2, z: 0, vehicleId: "", sittingPropId: "", presence: "online" }); people.set(id, player); }
  const journeys = new Journeys({
    nowMs: () => nowMs, player: id => people.get(id), people: () => people.entries(), zones: () => [ROOM], seatPosition: () => undefined, mayEnter: () => true, searchDelayMs: () => 0, farthestTalkM: () => 9,
    search: async () => { calls.searches += 1; return answer(); }, wayIsFree: () => { calls.checks += 1; return true; },
    walk: (id, _player, points) => { walks.set(id, points); return { points, index: 0 }; }, halt: id => { walks.delete(id); },
    leaveVehicle: (_id, player) => { player.vehicleId = ""; return true; }, sit: () => true, freeShutIn: () => false, send: (id, status) => { sent.push([id, status]); }, ...rules,
  });
  return { journeys, people, sent, walks, calls, wait: async (ms: number) => { nowMs += ms; journeys.tick(); await settle(); }, statuses: (id: string) => sent.filter(([to]) => to === id).map(([, status]) => status) };
}

test("two people who were given the same spot end beside each other", async () => {
  const f = office();
  for (const id of ["ann", "bob"]) f.journeys.start(id, { kind: "place", at: { x: 5, z: 0 } });
  await settle();
  const ends = ["ann", "bob"].map(id => f.walks.get(id)!.at(-1)!);
  assert.ok(distance(ends[0]!, ends[1]!) >= 0.9, `${distance(ends[0]!, ends[1]!)} m apart`);
  assert.deepEqual(f.statuses("bob").at(-1)!.destination, ends[1], "the mark lies where the person will stand");
});

test("whoever asked for a journey hears how it began and ended, once", async () => {
  for (const [act, outcome] of [
    ["arrive", "arrived"], ["stop", "cancelled"], ["again", "replaced"], ["leave", "person-left"],
  ] as const) {
    const f = office(), heard: Array<"start" | JourneyOutcome> = [];
    f.journeys.start("ann", { kind: "person", sessionId: "bob" }, { onStart: () => heard.push("start"), onEnd: end => heard.push(end) });
    await settle();
    if (act === "arrive") f.journeys.arrived("ann");
    if (act === "stop") f.journeys.cancel("ann");
    if (act === "again") f.journeys.start("ann", { kind: "place", at: { x: 1, z: 1 } });
    if (act === "leave") { f.people.delete("bob"); await f.wait(1_000); }
    assert.deepEqual(heard, ["start", outcome], act);
  }
});

test("somebody who is shut in is freed once and then walks; without help the reason is said", async () => {
  let shut = true;
  const answer = (): RouteSearchResult => shut ? { points: null, reason: "shut-in" } : { points: [{ x: 5, z: 0 }], destination: { x: 5, z: 0 } };
  const helped = office(answer, { freeShutIn: () => { shut = false; return true; } });
  helped.journeys.start("ann", { kind: "place", at: { x: 5, z: 0 } });
  await settle(); await helped.wait(300);
  assert.equal(helped.statuses("ann").at(-1)!.status, "started");
  shut = true;
  const alone = office(answer);
  alone.journeys.start("ann", { kind: "place", at: { x: 5, z: 0 } });
  await settle();
  assert.deepEqual([alone.statuses("ann").at(-1)!.status, alone.statuses("ann").at(-1)!.reason], ["unreachable", "shut-in"]);
});

test("a car that does not fit is left, and the rest of the way is walked", async () => {
  const f: ReturnType<typeof office> = office(() => f.people.get("ann")!.vehicleId ? { points: null, reason: "no-way" } : { points: [{ x: 5, z: 0 }], destination: { x: 5, z: 0 } });
  f.people.get("ann")!.vehicleId = "car";
  f.journeys.start("ann", { kind: "person", sessionId: "bob" });
  await settle(); await f.wait(300);
  assert.equal(f.people.get("ann")!.vehicleId, "");
  assert.equal(f.statuses("ann").at(-1)!.status, "started");
});

test("a change of the map checks a few ways in each tick, so many walkers do not hold it up", async () => {
  let row = 0;
  const f = office(() => { row += 2; return { points: [{ x: -5, z: row }], destination: { x: -5, z: row } }; });
  for (let index = 0; index < 60; index += 1) { const player = new PlayerState(); Object.assign(player, { username: `p${index}`, x: -index * 2, z: 9, vehicleId: "", presence: "online" }); f.people.set(`p${index}`, player); f.journeys.start(`p${index}`, { kind: "place", at: { x: 5, z: 0 } }); }
  await settle();
  f.calls.checks = 0;
  f.journeys.mapChanged();
  await f.wait(50);
  assert.ok(f.calls.checks > 0 && f.calls.checks <= 6, `${f.calls.checks} checks in one tick`);
  for (let tick = 0; tick < 10; tick += 1) await f.wait(50);
  assert.equal(f.calls.checks, 60, "and all of them soon");
});

test("a person who is held up again and again is told so instead of standing there silently", async () => {
  const f = office();
  f.journeys.start("ann", { kind: "place", at: { x: 5, z: 0 } });
  await settle();
  for (let turn = 0; turn < 4; turn += 1) { f.journeys.heldUp("ann"); await settle(); }
  assert.deepEqual([f.statuses("ann").at(-1)!.status, f.statuses("ann").at(-1)!.reason], ["blocked", "in-the-way"]);
  assert.equal(f.calls.searches, 4, "each time another way was looked for");
});

test("one lost answer after a long walk does not end the journey, with or without a way left", async () => {
  for (const change of ["the person walks on", "a wall is placed ahead"] as const) {
    let lost = 0, free = true;
    const f = office(() => lost-- > 0 ? null : { points: [{ x: 100, z: 0 }], destination: { x: 100, z: 0 } }, { wayIsFree: () => free });
    f.journeys.start("ann", { kind: "person", sessionId: "bob" });
    await settle();
    for (let second = 0; second < 12; second += 1) await f.wait(1_000);
    lost = 1;
    if (change === "the person walks on") f.people.get("bob")!.x += 5; else { free = false; f.journeys.mapChanged(); }
    await f.wait(50);
    free = true;
    assert.equal(f.calls.searches, 2, `${change}: another way is looked for`);
    assert.equal(f.walks.has("ann"), change === "the person walks on", "whoever has a way walks on");
    for (let turn = 0; turn < 5; turn += 1) await f.wait(100);
    assert.equal(f.calls.searches, 3, `${change}: and once more after the lost answer`);
    assert.equal(f.journeys.has("ann"), true, `${change}: ${JSON.stringify(f.statuses("ann").at(-1))}`);
    assert.ok(f.walks.has("ann"), change);
  }
});

test("a renewal that is never answered lets the person walk to the end of their way, and then says so", async () => {
  let answered = true;
  const f = office(() => answered ? { points: [{ x: 100, z: 0 }], destination: { x: 100, z: 0 } } : null);
  f.journeys.start("ann", { kind: "person", sessionId: "bob" });
  await settle();
  answered = false;
  f.people.get("bob")!.x += 50;
  for (let second = 0; second < 30; second += 1) await f.wait(1_000);
  assert.ok(f.walks.has("ann"), "still on the way");
  f.journeys.arrived("ann");
  for (let second = 0; second < 9; second += 1) await f.wait(1_000);
  assert.equal(f.journeys.has("ann"), true, "the patience begins where the way ends");
  for (let second = 0; second < 2; second += 1) await f.wait(1_000);
  assert.deepEqual([f.statuses("ann").at(-1)!.status, f.statuses("ann").at(-1)!.reason], ["unreachable", "busy"]);
});

test("a search that hangs is given up after ten seconds, and its late answer moves nobody", async () => {
  let answer: ((result: RouteSearchResult) => void) | undefined;
  const f = office(undefined, { search: () => new Promise(resolve => { answer = resolve; }) });
  f.journeys.start("ann", { kind: "place", at: { x: 5, z: 0 } });
  for (let second = 0; second < 11; second += 1) await f.wait(1_000);
  assert.equal(f.statuses("ann").at(-1)?.reason, "busy");
  answer!({ points: [{ x: 5, z: 0 }], destination: { x: 5, z: 0 } }); await settle();
  assert.equal(f.walks.has("ann"), false);
});

test("the found place counts as arrived even far from the person, but not when the person went out of reach meanwhile", async () => {
  for (const [walksOnM, arrives] of [[0, true], [1.2, false]] as const) {
    const f = office(() => ({ points: [{ x: 11, z: 0 }], destination: { x: 11, z: 0 } }));
    f.journeys.start("ann", { kind: "person", sessionId: "bob" }); // 9 m from Bob at x = 2
    await settle();
    f.people.get("ann")!.x = 11; f.people.get("bob")!.x -= walksOnM;
    f.journeys.arrived("ann"); await settle();
    assert.equal(f.statuses("ann").at(-1)!.status === "arrived", arrives, `${walksOnM} m`);
    assert.equal(f.calls.searches, arrives ? 1 : 2);
  }
});

test("a visitor who gets the place beside a taken one stays within hearing of the person", async () => {
  const f = office(() => ({ points: [{ x: 11, z: 0 }], destination: { x: 11, z: 0 } })); // 9 m from Bob, the farthest place
  for (const id of ["ann", "cid"]) f.journeys.start(id, { kind: "person", sessionId: "bob" });
  await settle();
  const ends = ["ann", "cid"].map(id => f.walks.get(id)!.at(-1)!);
  assert.ok(distance(ends[0]!, ends[1]!) >= 0.9);
  for (const end of ends) assert.ok(distance(end, f.people.get("bob")!) <= 9, `${distance(end, f.people.get("bob")!)} m`);
});

test("every started journey carries its own current movement acknowledgment, even without a request id",async()=>{
  const f=office();
  f.people.get("ann")!.lastMoveSeq=23;
  f.journeys.start("ann",{kind:"place",at:{x:5,z:0}});
  f.journeys.start("bob",{kind:"place",at:{x:5,z:0}});
  await settle();
  const ann=f.statuses("ann").find(status=>status.status==="started")!;
  const bob=f.statuses("bob").find(status=>status.status==="started")!;
  assert.equal(ann.lastMoveSeq,23);assert.equal(bob.lastMoveSeq,0);
  assert.equal(ann.requestId,undefined);assert.equal(bob.requestId,undefined);
  f.people.get("ann")!.lastMoveSeq=24;
  f.journeys.start("ann",{kind:"place",at:{x:6,z:0}},{requestId:"new-route"});
  await settle();
  assert.equal(f.statuses("ann").at(-1)!.lastMoveSeq,24);
});

test("a desk seat taken at arrival clears only its automatic horse before searching again", async () => {
  let release!: () => void;
  let searches = 0;
  const f = office(undefined, {
    search: async () => {
      if (++searches > 1) await new Promise<void>(resolve => { release = resolve; });
      return { points: [{ x: 20, z: 0 }], destination: { x: 20, z: 0 }, propId: "seat" };
    },
    walk: (_id, player, points) => { player.ridingHorse = true; return { points, index: 0 }; },
    sit: () => false,
  });
  f.journeys.start("ann", { kind: "desk", zoneId: ROOM.id });
  await settle();
  assert.equal(f.people.get("ann")!.ridingHorse, true);
  f.journeys.arrived("ann");
  assert.equal(searches, 2);
  assert.equal(f.people.get("ann")!.ridingHorse, false, "no stationary automatic horse while choosing another seat");
  f.journeys.cancel("ann");
  f.people.get("ann")!.ridingHorse = true;
  release(); await settle();
  assert.equal(f.people.get("ann")!.ridingHorse, true, "a cancelled search cannot clear a later later mount");
});
