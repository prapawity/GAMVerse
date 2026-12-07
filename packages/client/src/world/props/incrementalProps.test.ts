import assert from "node:assert/strict";
import test from "node:test";
import { ROOM_PROP_CATALOG, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { changedSceneryGroups, planScenery } from "./sceneryPlan";
import { diffProps, isIncrementalProp, sceneStructureLayout, sceneStructureSignature } from "./incrementalProps";

const SIGN = ROOM_PROP_CATALOG.find((item) => item.asset === "office-wayfinding-sign")!;
const VEHICLE = ROOM_PROP_CATALOG.find((item) => item.vehicleId)!;
const TREE = ROOM_PROP_CATALOG.find((item) => /tree/i.test(item.asset) && !item.geometry && !item.vehicleId && !item.interaction && !item.supportsPlacement)!;
const prop = (id: string, asset: string, x = 0, z = 0): RoomLayoutProp => ({ id, asset, x, z, width: 1, depth: 1, rotation: 0, collision: false });
const layout = (props: RoomLayoutProp[], extra: Partial<RoomLayout> = {}): RoomLayout => ({ version: 1, props, zones: [], walls: [], doors: [], ...extra });

test("ordinary props and scenery are incremental; vehicles and unknown assets are not", () => {
  assert.equal(isIncrementalProp(prop("a", SIGN.asset), false), true);
  assert.equal(isIncrementalProp(prop("v", VEHICLE.asset), false), false);
  assert.equal(isIncrementalProp(prop("t", TREE.asset), false), true, "editing a tree must not rebuild the whole scene");
  assert.equal(isIncrementalProp(prop("x", "does-not-exist"), false), false);
});

test("moving, adding or removing an incremental prop keeps the scene structure signature", () => {
  const base = layout([prop("a", SIGN.asset, 0, 0), prop("v", VEHICLE.asset, 5, 5)]);
  const edited = layout([prop("a", SIGN.asset, 9, 9), prop("b", SIGN.asset, 1, 1), prop("v", VEHICLE.asset, 5, 5)]);
  assert.equal(sceneStructureSignature(base), sceneStructureSignature(edited));
  const vehicleMoved = layout([prop("a", SIGN.asset), prop("v", VEHICLE.asset, 6, 5)]);
  assert.notEqual(sceneStructureSignature(base), sceneStructureSignature(vehicleMoved), "a vehicle edit still rebuilds");
  const zoneAdded = layout(base.props, { zones: [{ id: "z", kind: "meeting", name: "Z", x: 0, z: 0, width: 2, depth: 2, color: "#fff" }] });
  assert.notEqual(sceneStructureSignature(base), sceneStructureSignature(zoneAdded), "structure edits still rebuild");
  assert.deepEqual(sceneStructureLayout(base).props.map((p) => p.id), ["v"]);
});

test("diffProps reports added, removed and changed ids", () => {
  const a = prop("a", SIGN.asset), b = prop("b", SIGN.asset, 1, 1), c = prop("c", SIGN.asset, 2, 2);
  const diff = diffProps([a, b], [{ ...a }, { ...b, x: 5 }, c]);
  assert.deepEqual(diff.added.map((p) => p.id), ["c"]);
  assert.deepEqual(diff.changed.map((p) => p.id), ["b"]);
  assert.deepEqual(diff.removed, []);
  assert.deepEqual(diffProps([a, b], [a]).removed, ["b"]);
  assert.deepEqual(diffProps([a], [a]), { added: [], removed: [], changed: [] });
});

test("scenery plan batches model scenery per asset and reports only the batch that changed", () => {
  const ROCK = ROOM_PROP_CATALOG.find((item) => /rock/i.test(item.asset) && !item.geometry && !item.vehicleId && !item.interaction && !item.supportsPlacement)!;
  const trees = [0, 1, 2, 3].map((i) => prop(`t${i}`, TREE.asset, i * 3, 0));
  const rocks = [0, 1, 2, 3].map((i) => prop(`r${i}`, ROCK.asset, i * 3, 9));
  const noSprite = () => null;
  const before = planScenery([...trees, ...rocks], [], noSprite);
  assert.equal(before.instancedIds.size, 8);
  const after = planScenery([{ ...trees[0]!, rotation: 1.5 }, ...trees.slice(1), ...rocks], [], noSprite);
  assert.deepEqual([...changedSceneryGroups(before, after)], [`model:${TREE.asset}`]);
  const fewer = planScenery([...trees.slice(1), ...rocks], [], noSprite);
  assert.equal(fewer.instancedIds.has("t1"), false, "below the batch minimum a tree is drawn on its own");
});
