import assert from "node:assert/strict";
import test from "node:test";
import { GROUP_JOIN_DWELL_MS, GROUP_MERGE_DWELL_MS, ProximityGroups } from "./proximityGroups.js";
import { proximityNeighbors, voiceNeighbors } from "./proximityNeighbors.js";

const RADIUS = 10;
const TICK_MS = 100;
/** People on a line, moved by the test; the real neighbour rule decides who hears whom. */
function office(positions: Record<string, number>) {
  let ids = 0; let nowMs = 0; let previous: ReadonlyMap<string, ReadonlySet<string>> = new Map();
  const groups = new ProximityGroups(() => `group-${++ids}`);
  const moves: { sessionId: string; groupId: string | null }[] = [];
  const leavers: [string, string[]][] = [];
  const step = (durationMs = 0) => {
    const endMs = nowMs + durationMs;
    do {
      const { neighbors } = proximityNeighbors(Object.entries(positions).map(([id, x]) => [id, { x, z: 0 }]), previous, RADIUS);
      const changes = groups.update(neighbors, nowMs); previous = neighbors;
      moves.push(...changes.moves.map(({ sessionId, groupId }) => ({ sessionId, groupId })));
      leavers.push(...[...changes.leavers].map(([id, members]): [string, string[]] => [id, [...members].sort()]));
      if (nowMs < endMs) nowMs += TICK_MS; else break;
    } while (true);
  };
  return { groups, positions, step, moves, leavers };
}

test("two people who meet talk at once, and a third person never moves them to another room", () => {
  const { groups, positions, step, moves, leavers } = office({ a: 0, b: 3 });
  step();
  assert.equal(groups.get("a"), "group-1"); assert.equal(groups.get("b"), "group-1");
  moves.length = 0;
  positions.c = 6; step(GROUP_JOIN_DWELL_MS);
  assert.equal(groups.get("c"), "group-1", "the newcomer joins the running room");
  delete positions.c; step(GROUP_JOIN_DWELL_MS);
  assert.deepEqual(moves, [{ sessionId: "c", groupId: "group-1" }, { sessionId: "c", groupId: null }], "only the visitor moves");
  assert.deepEqual(leavers, [["group-1", ["c"]]], "only the visitor is removed from the voice room");
});

test("somebody who brushes past for less than the dwell time is not added", () => {
  const { groups, positions, step } = office({ a: 0, b: 3 });
  step();
  positions.c = 9; step(GROUP_JOIN_DWELL_MS - TICK_MS);
  assert.equal(groups.get("c"), undefined);
  delete positions.c; step(TICK_MS);
  positions.c = 9; step(GROUP_JOIN_DWELL_MS - TICK_MS);
  assert.equal(groups.get("c"), undefined, "a second visit starts the dwell time again");
});

test("people who arrive together join the group together instead of opening a room of their own first", () => {
  const { positions, step, moves } = office({ a: 0, b: 3 });
  step(); moves.length = 0;
  positions.c = 9; positions.d = 12; step(GROUP_JOIN_DWELL_MS);
  assert.deepEqual(moves, [{ sessionId: "c", groupId: "group-1" }, { sessionId: "d", groupId: "group-1" }]);
});

test("a split keeps the room for the larger part, and only the other part moves", () => {
  const { groups, positions, step, moves, leavers } = office({ a: 0, b: 8, c: 16, d: 24, e: 32 });
  step(); moves.length = 0;
  positions.d = 60; positions.e = 63; step();
  assert.deepEqual(["a", "b", "c"].map(id => groups.get(id)), ["group-1", "group-1", "group-1"]);
  assert.deepEqual(["d", "e"].map(id => groups.get(id)), ["group-2", "group-2"]);
  assert.deepEqual(moves.map(move => move.sessionId).sort(), ["d", "e"]);
  assert.deepEqual(leavers, [["group-1", ["d", "e"]]]);
});

test("two groups merge only after standing together, and the larger one is not cut", () => {
  const { groups, positions, step, moves } = office({ a: 0, b: 3, c: 100, d: 103, e: 106 });
  step(); const larger = groups.get("c"); moves.length = 0;
  positions.a = 94; positions.b = 91; step(GROUP_MERGE_DWELL_MS - TICK_MS);
  assert.equal(moves.length, 0);
  step(TICK_MS);
  assert.deepEqual(moves.map(move => [move.sessionId, move.groupId]).sort(), [["a", larger], ["b", larger]]);
});

test("a group that dissolved gets a new room when the same people meet again", () => {
  const { groups, positions, step } = office({ a: 0, b: 3 });
  step(); positions.b = 50; step();
  assert.equal(groups.size, 0);
  positions.b = 3; step();
  assert.equal(groups.get("a"), "group-2", "an old ticket does not open the new conversation");
});

test("removing a session leaves the rest of its group in place", () => {
  const { groups, step } = office({ a: 0, b: 3, c: 6 });
  step(); groups.delete("c");
  assert.deepEqual([...groups.members("group-1")].sort(), ["a", "b"]);
  assert.equal(groups.get("c"), undefined);
});

test("a partition through a continuous floor separates adjacent rooms even under one roof", () => {
  const wall = (id: string, x: number, z: number, axis: "horizontal" | "vertical", length: number) =>
    ({ id, axis, x, z, length, thickness: 0.2, height: 3 });
  const { neighbors, indoor } = voiceNeighbors(["a", "b", "c", "d"].map((id, i) =>
    [id, { x: [-9, -0.25, 0.25, 9][i]!, z: 0 }] as const), new Map(), 2, {
    version: 1, props: [], doors: [], zones: [],
    floors: [{ id: "hall", x: 0, z: 0, width: 20, depth: 10, look: "planks" }],
    walls: [wall("n", 0, -5, "horizontal", 20), wall("s", 0, 5, "horizontal", 20),
      ...[-10, 0, 10].map(x => wall(String(x), x, 0, "vertical", 10))],
  });
  const groups = new ProximityGroups();
  groups.update(neighbors, 0, indoor);
  assert.equal(groups.size, 4);
  assert.equal(groups.get("a"), groups.get("b"));
  assert.equal(groups.get("c"), groups.get("d"));
  assert.notEqual(groups.get("b"), groups.get("c"));
});
