import assert from "node:assert/strict";
import test from "node:test";
import { chooseVisibleCameras, gridColumns, MAX_VISIBLE_CAMERAS } from "./visibleCameras";

const cameras = (...spoke: number[]) => spoke.map((lastSpokeAtMs, index) => ({ key: `p${index}`, lastSpokeAtMs }));

test("everybody is shown while there is room, and nobody changes place when somebody talks or joins", () => {
  const first = chooseVisibleCameras(cameras(0, 0, 0), []);
  assert.deepEqual(first, ["p0", "p1", "p2"]);
  assert.deepEqual(chooseVisibleCameras(cameras(0, 0, 900, 0), first), ["p0", "p1", "p2", "p3"]);
  assert.deepEqual(chooseVisibleCameras(cameras(0, 0, 900).slice(1), first), ["p1", "p2"], "a camera that went off leaves its place");
});

test("a hidden speaker takes the place of the person who was silent the longest", () => {
  const everybody = cameras(50, 10, 30, 0);
  assert.deepEqual(chooseVisibleCameras(everybody, ["p0", "p1", "p2"], null, 3), ["p0", "p1", "p2"]);
  everybody[3]!.lastSpokeAtMs = 60;
  assert.deepEqual(chooseVisibleCameras(everybody, ["p0", "p1", "p2"], null, 3), ["p0", "p3", "p2"]);
});

test("the camera a person opened is always among the visible ones, and 30 cameras stay within the limit", () => {
  assert.ok(chooseVisibleCameras(cameras(50, 10, 30, 0), ["p0", "p1", "p2"], "p3", 3).includes("p3"));
  assert.equal(chooseVisibleCameras(cameras(...Array(30).fill(0)), []).length, MAX_VISIBLE_CAMERAS);
});

test("the grid follows the number of people", () => {
  assert.deepEqual([1, 2, 3, 4, 6, 9, 12].map(count => gridColumns(count)), [1, 2, 2, 2, 3, 3, 4]);
});
