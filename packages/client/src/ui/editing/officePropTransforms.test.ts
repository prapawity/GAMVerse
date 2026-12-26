import assert from "node:assert/strict";
import test from "node:test";
import { ROOM_PROP_CATALOG, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { clampPropPoint, moveBuilding, moveFurniture, placeBuilding, placeFurniture, rotateBuilding, rotateFurniture, type PlacementFeedback, type PropDefinition } from "./officePropTransforms.js";

const dimensions = { width: 60, depth: 60 };
const small = ROOM_PROP_CATALOG.find(item => item.placementClass === "small" && !item.allowFloorPlacement)!;
const floorSmall = ROOM_PROP_CATALOG.find(item => item.placementClass === "small" && item.allowFloorPlacement)!;
const surface = ROOM_PROP_CATALOG.find(item => item.placementClass === "surface")!;
const shelf = ROOM_PROP_CATALOG.find(item => item.placementClass === "shelf")!;
const prop = (definition: PropDefinition, id: string, rest: Partial<RoomLayoutProp> = {}): RoomLayoutProp => ({ id, asset: definition.asset, width: definition.width, depth: definition.depth, collision: definition.collision, x: 0, z: 0, rotation: 0, ...rest });
const layout = (props: RoomLayoutProp[]): RoomLayout => ({ version: 1, props, zones: [], walls: [], doors: [], dimensions });
const clear: PlacementFeedback = { refused: () => false, warn: () => {} };

test("placement clamps the footprint before looking for support and ignores stale preview elevation", () => {
  const point = clampPropPoint(small, { x: 100, z: -100, elevation: 99 }, dimensions);
  assert.deepEqual(point, { x: 30 - small.width / 2, z: -30 + small.depth / 2 });
  const table = prop(surface, "table", { ...point, width: 20, depth: 20, elevation: 1 });
  const current = [table], next = placeFurniture(current, small, "new", point, clear);
  assert.equal(next.length, 2); assert.equal(next[0], table);
  assert.equal(next[1]?.elevation, 1 + surface.height);
  assert.equal(next[1]?.rotation, 0);
});
test("unsupported small furniture and refused placements keep the exact original array", () => {
  const current: RoomLayoutProp[] = [];
  assert.equal(placeFurniture(current, small, "new", { x: 0, z: 0 }, clear), current);
  let warnings = 0;
  const blocked = { refused: () => true, warn: () => { warnings++; } };
  assert.equal(placeFurniture(current, floorSmall, "new", { x: 0, z: 0 }, blocked), current);
  assert.equal(warnings, 0);
  assert.equal(placeBuilding(layout(current), small, "map", { x: 0, z: 0 }).props.length, 1, "map placement keeps its different support policy");
});
test("a successful placement checks refusal before warning and leaves the prior draft untouched", () => {
  const events: string[] = [], current: RoomLayoutProp[] = [];
  const next = placeFurniture(current, floorSmall, "new", { x: 4, z: 5 }, {
    refused: (_candidate, compared) => { assert.equal(compared, current); events.push("check"); return false; },
    warn: (candidate, compared) => { assert.equal(compared.at(-1), candidate); events.push("warn"); },
  });
  assert.deepEqual(events, ["check", "warn"]);
  assert.equal(current.length, 0); assert.equal(next.length, 1);
});
test("group dragging is all-or-nothing and preserves its existing elevation without support recomputation", () => {
  const first = prop(floorSmall, "one", { elevation: 2 }), second = prop(floorSmall, "two", { x: 4, elevation: 3 }), current = [first, second];
  const rejected = moveFurniture(current, ["one", "two"], "one", { x: 10, z: 5, elevation: 90 }, { refused: moved => moved.id === "two", warn: () => assert.fail("no seat warnings on group drag") });
  assert.equal(rejected, current);
  const moved = moveFurniture(current, ["one", "two"], "one", { x: 10, z: 5, elevation: 90 }, clear);
  assert.deepEqual(moved.map(item => [item.x, item.z, item.elevation]), [[10, 5, 2], [14, 5, 3]]);
});
test("single furniture movement allows floor-enabled small items while building movement requires support", () => {
  const item = prop(floorSmall, "one", { elevation: 2 }), current = [item];
  const moved = moveFurniture(current, [], item.id, { x: 4, z: 3, elevation: 99 }, clear);
  assert.equal(moved[0]?.x, 4); assert.equal(moved[0]?.elevation, undefined);
  const building = moveBuilding(layout(current), item.id, { x: 4, z: 3 });
  assert.equal(building.props[0], item);
  const unsupported = prop(small, "small", { elevation: 1 });
  assert.equal(moveFurniture([unsupported], [], unsupported.id, { x: 4, z: 3 }, clear)[0], unsupported);
});
test("furniture turns keep tabletop centres and floor height; buildings snap and may take a supporting height", () => {
  const tabletop = prop(floorSmall, "small", { x: 0.2, z: 0.3 });
  const turned = rotateFurniture([tabletop], tabletop.id, dimensions, () => false)[0]!;
  assert.deepEqual([turned.x, turned.z, turned.rotation], [0.2, 0.3, Math.PI / 2]);
  const table = prop(shelf, "table", { width: 20, depth: 20 }), floorShelf = prop(shelf, "shelf");
  const current = [table, floorShelf];
  assert.equal(rotateFurniture(current, "shelf", dimensions, () => false)[1]?.elevation, undefined);
  assert.equal(rotateBuilding(layout(current), "shelf", dimensions).props[1]?.elevation, shelf.height);
});
test("raised rotations without support and explicit placement refusals retain object identity", () => {
  const raised = prop(small, "small", { elevation: 1 }), current = [raised];
  assert.equal(rotateFurniture(current, raised.id, dimensions, () => false)[0], raised);
  assert.equal(rotateBuilding(layout(current), raised.id, dimensions).props[0], raised);
  const floor = prop(floorSmall, "floor");
  assert.equal(rotateFurniture([floor], floor.id, dimensions, () => true)[0], floor);
  const missing = moveBuilding(layout(current), "absent", { x: 2, z: 2 });
  assert.notEqual(missing.props, current); assert.equal(missing.props[0], raised);
});


test("new floor seats turn toward the nearby surface without inheriting preview rotation or height", () => {
  const seat = ROOM_PROP_CATALOG.find(item => item.interaction === "sit")!, table = prop(surface, "table");
  const placed = placeFurniture([table], seat, "seat", { x: surface.width / 2 + 1, z: 0 }, clear);
  assert.equal(placed[1]?.rotation, Math.PI / 2);
  assert.equal(placed[1]?.elevation, undefined);
});
