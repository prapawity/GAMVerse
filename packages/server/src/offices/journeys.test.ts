import assert from "node:assert/strict";
import test from "node:test";
import { PlayerState, type JourneyStatus, type Position, type RoomLayoutZone } from "@gammyverse/shared";
import { Journeys, type JourneyOutcome, type JourneyRoom } from "./journeys.js";
import type { RouteSearchResult } from "./routeSearchProtocol.js";

const ROOM: RoomLayoutZone = { id: "room", kind: "meeting", name: "Room", x: 20, z: 0, width: 8, depth: 8, color: "#ffffff" };
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);
const settle = () => new Promise<void>(resolve => setImmediate(resolve));

/** An office without furniture in which every search ends where `answer` says. */
function office(answer: () => RouteSearchResult | null = () => ({ points: [{ x: 5, z: 0 }], destination: { x: 5, z: 0 } }), rules: Partial<JourneyRoom> = {}) {
  const people = new Map<string, PlayerState>(), sent: Array<[string, JourneyStatus]> = [], walks = new Map<string, Position[]>();
  let nowMs = 0;
  const calls = { searches: 0, checks: 0 };
  for (const id of ["ann", "bob", "cid"]) { const player = new PlayerState(); Object.assign(player, { username: id, displayName: id, x: people.size * 2, z: 0, vehicleId: "", sittingPropId: "", presence: "online" }); people.set(id, player); }
  const journeys = new Journeys({
    nowMs: () => nowMs, player: id => people.get(id), people: () => people.entries(), zones: () => [ROOM], seatPosition: () => undefined, mayEnter: () => true, searchDelayMs: () => 0,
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
