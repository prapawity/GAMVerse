import test from "node:test";
import assert from "node:assert/strict";
import { nearestActivity } from "./activityView";
import type { RoomLayoutProp } from "@gammyverse/shared";
const prop = (asset: string, rotation = 0): RoomLayoutProp => ({
  id: asset,
  asset,
  rotation,
  x: 10,
  z: 20,
  width: 6,
  depth: 24,
  collision: false,
});
test("a rotated kart track can be joined along the bends", () => {
  const track = { ...prop("activity-kart", Math.PI / 2), width: 32, depth: 44 };
  for (const x of [-10, 30]) assert.equal(nearestActivity([track], { x, z: 20 }), track);
  assert.equal(nearestActivity([track], { x: 10, z: 40 }), null);
});
test("tennis is reachable from either end of a rotated court", () => {
  const court = { ...prop("activity-tennis", Math.PI / 2), width: 10 };
  for (const x of [-1, 21]) assert.equal(nearestActivity([court], { x, z: 20 }), court);
  assert.equal(nearestActivity([court], { x: 10, z: 28 }), null);
});
test("badminton is reachable from either end of a rotated court", () => {
  const court = prop("activity-badminton", Math.PI / 2);
  for (const x of [4, 16]) assert.equal(nearestActivity([court], { x, z: 20 }), court);
  assert.equal(nearestActivity([court], { x: 10, z: 27 }), null);
});
test("table tennis can be joined at either end of a rotated table", () => {
  const table = prop("activity-pingpong", Math.PI / 2);
  for (const x of [6, 14]) assert.equal(nearestActivity([table], { x, z: 20 }), table);
  assert.equal(nearestActivity([table], { x: 10, z: 27 }), null);
});
test("running interaction follows the start gate and rotated track", () => {
  const race = prop("activity-race");
  assert.equal(nearestActivity([race], { x: 10, z: 29 })?.id, race.id);
  assert.equal(nearestActivity([race], { x: 10, z: 20 }), null);
  const turned = prop("activity-race", Math.PI / 2);
  assert.equal(nearestActivity([turned], { x: 19, z: 20 })?.id, turned.id);
});
test("basketball interaction is at its shooting spot and ignores ordinary props", () => {
  const court = prop("activity-basketball");
  assert.equal(nearestActivity([court, prop("desk")], { x: 10, z: 23 })?.id, court.id);
  assert.equal(nearestActivity([prop("desk")], { x: 10, z: 23 }), null);
  assert.equal(nearestActivity([court], undefined), null);
});
test("a rotated mini golf course accepts players at its tee and cup", () => {
  const course = prop("activity-golf", Math.PI / 2);
  for (const x of [4, 16]) assert.equal(nearestActivity([course], { x, z: 20 }), course);
  assert.equal(nearestActivity([course], { x: 10, z: 27 }), null);
});
test("a rotated football pitch allows interaction at both goals", () => {
  const pitch = prop("activity-football", Math.PI / 2);
  for (const x of [-3, 23]) assert.equal(nearestActivity([pitch], { x, z: 20 }), pitch);
  assert.equal(nearestActivity([pitch], { x: 10, z: 33 }), null);
});
