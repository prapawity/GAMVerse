import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayout } from "@gammyverse/shared";
import { planOf, roomProblems, withDoors } from "./newRoom";
import { wallLength } from "./roomDraft";

const map = { width: 60, depth: 60 }, empty = { dimensions: map, zones: [], walls: [], doors: [], props: [] } as unknown as RoomLayout;
const area = { x: 0, z: 0, width: 8, depth: 6 }, plan = planOf(area);
const keys = (layout: RoomLayout, room = plan) => roomProblems(layout, room, map).map(({ said }) => said[0]);

test("a room on an empty place can be built", () => assert.deepEqual(keys(empty), []));

test("doors stand evenly, one alone in the middle, and too many of them do not fit in a short wall", () => {
  assert.deepEqual(withDoors(withDoors(plan, { count: 3 }), { count: 1 }).entrance.offsets, [0]);
  assert.deepEqual(withDoors(plan, { count: 3 }).entrance.offsets, [-3.4, 0, 3.4]);
  assert.deepEqual(withDoors(plan, { side: "east", count: 2 }).entrance.offsets, [-2.4, 2.4]);
  const short = withDoors(planOf({ ...area, width: 4 }), { count: 4 });
  assert.equal(wallLength(short, "south"), 4);
  assert.deepEqual(keys(empty, short), ["room.wallShort"]);
});

test("doors that were pushed into each other are named", () =>
  assert.deepEqual(keys(empty, { ...plan, entrance: { ...plan.entrance, count: 2, offsets: [0, 0.5] } }), ["room.doorsMeet"]));

test("the edge of the map and another room stop it", () => {
  assert.ok(keys(empty, planOf({ ...area, x: 28 })).includes("room.atEdge"));
  const taken = { ...empty, zones: [{ id: "a", name: "A", kind: "meeting", x: 6, z: 0, width: 6, depth: 6 }] } as unknown as RoomLayout;
  assert.ok(keys(taken).includes("room.onRoom"));
  assert.ok(!keys({ ...taken, zones: [{ ...taken.zones[0], x: 7 }] }).includes("room.onRoom"), "rooms may share a wall");
});

test("without walls no door can be wrong", () =>
  assert.deepEqual(keys(empty, { ...withDoors(planOf({ ...area, width: 4 }), { count: 4 }), enclosed: false }), []));
