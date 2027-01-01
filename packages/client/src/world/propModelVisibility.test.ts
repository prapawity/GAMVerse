import assert from "node:assert/strict";
import test from "node:test";
import { Object3D } from "three";
import type { RoomLayoutZone } from "@gammyverse/shared";
import { PropModelVisibility, propVisibilityFocus, type DeferredPropModel } from "./propModelVisibility";
import { PROP_RENDER_CULL_INTERVAL_MS } from "./propDistanceCulling";
import { RoadsideSceneryVisibility } from "./roadsideScenery";
import { coveredZoneIndex } from "./coveredZoneIndex";
import { isCoveredPosition } from "./zoneVisibility";
const room: RoomLayoutZone = { id: "room", name: "Room", kind: "meeting", x: 0, z: 0, width: 10, depth: 10, color: "#fff" };
function pending(id: string, x: number): DeferredPropModel {
  return { propId: id, position: { x, z: 100 }, started: false, start() { this.started = true; } };
}
test("covered-room index matches direct checks at boundaries and for large rooms", () => {
  const rooms = [room, { ...room, id: "negative", x: -16, z: -16, width: 12 }, { ...room, id: "large", x: 3000, width: 2000, depth: 2000 }];
  const indexed = coveredZoneIndex(rooms);
  for (const x of [-22.1, -22, -16, -10, -5, 0, 5, 5.1, 1999, 2000, 3000, 4000, 4001]) {
    for (const z of [-22, -16, -10, -5, 0, 5, 6, 999, 1001]) {
      assert.equal(indexed({ x, z }), isCoveredPosition({ x, z }, rooms), `x=${x}, z=${z}`);
    }
  }
});
test("covered room props neither load nor render, entry renders immediately and loads on the next interval", () => {
  const controller = new PropModelVisibility();
  const indoors = pending("in", 100);
  const outdoors = pending("out", 110);
  const visual = new Object3D();
  visual.position.set(100, 0, 100);
  const roadside = new RoadsideSceneryVisibility([]);
  const offset = { x: 100, z: 100 };
  controller.update(0, false, undefined, offset, roadside, [indoors, outdoors], [visual], [room], offset);
  assert.equal(indoors.started, false);
  assert.equal(outdoors.started, true);
  assert.equal(visual.visible, false);
  controller.update(1, false, undefined, offset, roadside, [indoors], [visual], [], offset);
  // Entering resets the render cull so the visual opens immediately, but model loads stay on the load interval (1fb17c6a).
  assert.equal(visual.visible, true);
  assert.equal(indoors.started, false);
  controller.update(PROP_RENDER_CULL_INTERVAL_MS, false, undefined, offset, roadside, [indoors], [visual], [], offset);
  assert.equal(indoors.started, true);
  assert.equal(visual.visible, true);
});
test("a round of slow models ends early, so that the frame goes on", () => {
  const controller = new PropModelVisibility(), roadside = new RoadsideSceneryVisibility([]), offset = { x: 0, z: 0 };
  const slow = Array.from({ length: 4 }, (_, i) => ({ propId: `slow-${i}`, position: { x: i, z: 0 }, started: false, start() { this.started = true; for (const until = performance.now() + 5; performance.now() < until;); } }));
  const started = () => slow.filter((model) => model.started).length;
  controller.update(0, false, undefined, offset, roadside, slow, [], [], offset);
  assert.equal(started(), 1);
  controller.update(PROP_RENDER_CULL_INTERVAL_MS, false, undefined, offset, roadside, slow, [], [], offset);
  assert.deepEqual(slow.map((model) => model.started), [true, true, false, false], "the nearest first, one per round");
});
test("editing loads and renders every prop wherever the camera faces", () => {
  const controller = new PropModelVisibility();
  const far = pending("far", 100);
  const farVisual = new Object3D();
  farVisual.position.set(100, 0, 100);
  farVisual.userData.officeMapPropId = "far";
  const roadside = new RoadsideSceneryVisibility([{ id: "far", x: 0, z: 0, width: 1, depth: 1, rotation: 0 }]);
  const offset = { x: 100, z: 100 };
  controller.update(0, true, { x: 0, z: 0, rotation: Math.PI }, propVisibilityFocus({ x: 1000, z: 200 }, { x: 1000, z: 100 }), roadside, [far], [farVisual], [], offset);
  assert.equal(far.started, true);
  assert.equal(farVisual.visible, true);
});
test("standing at your own desk still shows the props in the rooms next to it", () => {
  const desk: RoomLayoutZone = { id: "desk", name: "Desk", kind: "private", x: 0, z: 0, width: 4, depth: 4, color: "#fff" };
  const controller = new PropModelVisibility();
  const offset = { x: 100, z: 100 };
  const neighbour = new Object3D();
  neighbour.position.set(106, 0, 100);
  const local = { x: 0, z: 0 };
  controller.update(0, false, local, offset, new RoadsideSceneryVisibility([]), [], [neighbour], [], offset, false, [desk], "desk");
  assert.equal(neighbour.visible, true);
});
test("the prop editor loads and shows every prop however far the camera focus is", () => {
  const controller = new PropModelVisibility();
  const far = pending("far", 100);
  const farVisual = new Object3D();
  farVisual.position.set(100, 0, 100);
  farVisual.userData.officeMapPropId = "far";
  const roadside = new RoadsideSceneryVisibility([{ id: "far", x: 0, z: 0, width: 1, depth: 1, rotation: 0 }]);
  const offset = { x: 100, z: 100 };
  controller.update(0, true, { x: 0, z: 0 }, propVisibilityFocus({ x: 1000, z: 200 }, { x: 1000, z: 100 }), roadside, [far], [farVisual], [], offset, true);
  assert.equal(far.started, true);
  assert.equal(farVisual.visible, true);
});
test("in play, props the camera looks at stay visible even behind the character", () => {
  const controller = new PropModelVisibility();
  const behind = new Object3D();
  behind.position.set(100, 0, 40);
  behind.userData.officeMapPropId = "behind";
  const roadside = new RoadsideSceneryVisibility([{ id: "behind", x: 0, z: -60, width: 1, depth: 1, rotation: 0 }]);
  const offset = { x: 100, z: 100 };
  // The character faces +z; the camera has orbited round to look toward -z.
  controller.update(0, false, { x: 0, z: 0, rotation: 0 }, propVisibilityFocus({ x: 100, z: 110 }, { x: 100, z: 90 }), roadside, [], [behind], [], offset);
  assert.equal(behind.visible, true);
});
test("a stationary camera discovers newly prepared pending props and newly completed visuals", () => {
  const controller = new PropModelVisibility(), roadside = new RoadsideSceneryVisibility([]), offset = { x: 100, z: 100 };
  const pendingLoads: DeferredPropModel[] = [], visuals: Object3D[] = [];
  const update = (nowMs: number) => controller.update(nowMs, false, { x: 0, z: 0 }, offset, roadside, pendingLoads, visuals, [], offset);
  update(0);
  const arriving = pending("late", 100);
  pendingLoads.push(arriving);
  update(PROP_RENDER_CULL_INTERVAL_MS);
  assert.equal(arriving.started, true);
  const completed = new Object3D(); completed.position.set(100, 0, 100); completed.visible = false;
  visuals.push(completed);
  update(PROP_RENDER_CULL_INTERVAL_MS * 2);
  assert.equal(completed.visible, true);
});
