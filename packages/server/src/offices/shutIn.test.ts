import assert from "node:assert/strict";
import test from "node:test";
import { CAMPUS_WORLD, ROOM_PROP_CATALOG, JOURNEY_WORDS, MOVED_ASIDE_EVENT, campusWorldFromConfig, isPositionWalkable, isMovedAside, roomPropSeatReference, type Position, type RoomLayoutProp, type RoomLayoutZone } from "@gammyverse/shared";
import { freePlaceNear } from "./shutIn.js";
import { withWalkRoom, type WalkRoom } from "./walkRoomKit.js";

const dimensions = { width: 60, depth: 60 };
const crate = (id: string, x: number, z: number): RoomLayoutProp => ({ id, asset: "vx-crate-big-oak", x, z, rotation: 0, width: 1, depth: 1, collision: true });
const chair: RoomLayoutProp = { id: "chair", asset: ROOM_PROP_CATALOG.find(item => item.interaction === "sit")!.asset, x: 0, z: 0, rotation: 0, width: 1, depth: 1, collision: true };
const zone: RoomLayoutZone = { id: "room", name: "Room", kind: "meeting", x: 0, z: 0, width: 8, depth: 8, color: "#ffffff" };
/** Four walls around the room, with a door in the south wall. */
const walls = [
  { id: "north", x: 0, z: -4, axis: "horizontal" as const, length: 8, thickness: 0.2, height: 2.5 }, { id: "south", x: 0, z: 4, axis: "horizontal" as const, length: 8, thickness: 0.2, height: 2.5 },
  { id: "west", x: -4, z: 0, axis: "vertical" as const, length: 8, thickness: 0.2, height: 2.5 }, { id: "east", x: 4, z: 0, axis: "vertical" as const, length: 8, thickness: 0.2, height: 2.5 },
];
const door = { id: "door", wallId: "south", offset: 0, width: 1.6 };
const gap = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);
const walkable = (kit: WalkRoom, id: string) => isPositionWalkable(kit.player(id), (kit.room as unknown as { world: typeof CAMPUS_WORLD }).world);
const walkEast = async (kit: WalkRoom, id: string) => {
  const before = kit.player(id).x;
  for (let turn = 0; turn < 20; turn += 1) { kit.internals.movementInputs.set(id, { x: 1, z: 0, sprint: false, receivedAt: performance.now() }); await kit.tick(); }
  return kit.player(id).x - before;
};

test("somebody on whom a table is put stands beside it within a second, in the same room, is told so and can walk", () => withWalkRoom({ layout: { dimensions, zones: [zone], walls, doors: [door] }, people: { ada: { x: 3.4, z: -3 } } }, async kit => {
  kit.applyLayout({ dimensions, zones: [zone], walls, doors: [door], props: [crate("table", 3, -3)] });
  await kit.tick(1);
  const ada = kit.player("ada");
  assert.ok(walkable(kit, "ada"), `still stuck at ${ada.x}, ${ada.z}`);
  assert.ok(Math.abs(ada.x) < 4 && Math.abs(ada.z) < 4, "the next room is nearer, but it is not theirs");
  assert.ok(gap(ada, { x: 3.4, z: -3 }) < 2.5);
  const told = kit.sent("ada", MOVED_ASIDE_EVENT);
  assert.equal(told.length, 1);
  assert.ok(isMovedAside(told[0]) && JOURNEY_WORDS.movedAside[told[0].why]);
  await kit.say("ada", "auto-move", { x: 0, z: 15 });
  await kit.walk("ada");
  assert.ok(gap(kit.player("ada"), { x: 0, z: 15 }) < 0.5);
}));

test("somebody in a gap that is closed on all sides gets out as well", () => {
  const around = [crate("n", 0, -1), crate("s", 0, 1), crate("w", -1, 0), crate("e", 1, 0), crate("nw", -1, -1), crate("ne", 1, -1), crate("sw", -1, 1), crate("se", 1, 1)].map(prop => ({ ...prop, x: prop.x * 1.1, z: prop.z * 1.1 }));
  return withWalkRoom({ layout: { dimensions, props: around.slice(1) }, people: { ada: { x: 0, z: 0 } } }, async kit => {
    kit.applyLayout({ dimensions, props: around });
    await kit.tick(1);
    assert.ok(gap(kit.player("ada"), { x: 0, z: 0 }) > 1.2, "still in the gap");
    assert.ok(Math.abs(await walkEast(kit, "ada")) > 1, "and can walk with the keys");
  });
});

test("whoever sits or walks through things on purpose is left alone; the key let go inside a table leads out of it", () => withWalkRoom({ layout: { dimensions, props: [chair] }, people: { ada: { x: 0, z: 1 }, bo: { x: 10, z: 0 } } }, async kit => {
  await kit.say("ada", "sit", { seatId: roomPropSeatReference("chair", 0) });
  await kit.walk("ada");
  assert.ok(kit.player("ada").sittingPropId);
  const beside = { x: kit.player("ada").x, z: kit.player("ada").z };
  await kit.say("bo", "ghost-mode", { enabled: true });
  kit.applyLayout({ dimensions, props: [chair, crate("box", beside.x, beside.z + 0.3), crate("table", 10, 0)] });
  await kit.tick(1);
  assert.ok(kit.player("ada").sittingPropId, "still sits");
  assert.deepEqual(kit.sent("ada", MOVED_ASIDE_EVENT), []);
  assert.deepEqual([kit.player("bo").x, kit.player("bo").z], [10, 0]);
  await kit.say("bo", "ghost-mode", { enabled: false });
  assert.ok(walkable(kit, "bo"), "out at once");
  assert.deepEqual(kit.sent("bo", MOVED_ASIDE_EVENT), [], "nothing was placed, so nothing is said");
}));

test("somebody behind a door that was closed up is let out by the first walk they ask for", () => withWalkRoom({ layout: { dimensions, zones: [zone], walls, doors: [door] }, people: { ada: { x: 0, z: 0 } } }, async kit => {
  kit.applyLayout({ dimensions, zones: [zone], walls, doors: [], props: [] });
  await kit.tick(1);
  assert.deepEqual([kit.player("ada").x, kit.player("ada").z], [0, 0], "a room to walk in is no trap: nobody is thrown out of it");
  await kit.say("ada", "auto-move", { x: 0, z: 15 });
  await kit.walk("ada");
  assert.ok(gap(kit.player("ada"), { x: 0, z: 15 }) < 0.5, JSON.stringify(kit.journey("ada")));
  assert.deepEqual(kit.sent("ada", MOVED_ASIDE_EVENT), [{ why: "shut-in" }]);
}));

test("the free place keeps clear of others, of small gaps, of locked rooms and of cliffs", () => {
  const world = (props: RoomLayoutProp[]) => campusWorldFromConfig({ version: 1, layout: { version: 1, dimensions, props, zones: [], walls: [], doors: [] } });
  const flat = { others: [], zones: [], heightAt: () => 0 };
  const table = [crate("table", 0, 0)];
  const near = freePlaceNear({ x: 0.4, z: 0 }, { ...flat, world: world(table) })!;
  assert.ok(near.x > 0.5 && gap(near, { x: 0.4, z: 0 }) < 1, JSON.stringify(near));
  const beside = freePlaceNear({ x: 0.4, z: 0 }, { ...flat, world: world(table), others: [near] })!;
  assert.ok(gap(beside, near) >= 0.9);
  assert.ok(freePlaceNear({ x: 0.4, z: 0 }, { ...flat, world: world(table), heightAt: x => x > 0.5 ? 2 : 0 })!.x <= 0.5);
  const locked = { ...world(table), accessOverlay: [{ x: 4.6, z: 0, width: 8, depth: 8 }] };
  assert.ok(freePlaceNear({ x: 0.4, z: 0 }, { ...flat, world: locked })!.x < 0.6);
  const full = { ...world([]), accessOverlay: [{ x: 0, z: 0, width: 60, depth: 60 }] };
  assert.equal(freePlaceNear({ x: 0, z: 0 }, { ...flat, world: full }), null);
});
