import assert from "node:assert/strict";
import test from "node:test";
import { writeMap2dFollowProjection } from "../map2d/map2dFrameChanges";
import type { Map2dProjection } from "../map2d/map2dProjection";
import { FreeMiddle, middleOf } from "./freeMiddle";

const WIDTH_PX = 1000, HEIGHT_PX = 600;
const PANEL = { left: 400, top: 0, right: WIDTH_PX, bottom: HEIGHT_PX };

test("the middle of the free part is measured from the middle of the map", () => {
  assert.deepEqual(middleOf(PANEL, WIDTH_PX, HEIGHT_PX), { x: 200, y: 0 });
  assert.deepEqual(middleOf(null, WIDTH_PX, HEIGHT_PX), { x: 0, y: 0 });
  assert.deepEqual(middleOf({ left: 0, top: 0, right: 40, bottom: HEIGHT_PX }, WIDTH_PX, HEIGHT_PX), { x: 0, y: 0 }, "too small for a person");
});

test("it glides there and arrives, and stands there at once for people who want no motion", () => {
  const middle = new FreeMiddle();
  middle.free = PANEL;
  const first = middle.frame(WIDTH_PX, HEIGHT_PX, 1 / 60, false).x;
  assert.ok(first > 0 && first < 200, String(first));
  let last = first;
  for (let at = 0; at < 60; at += 1) last = middle.frame(WIDTH_PX, HEIGHT_PX, 1 / 60, false).x;
  assert.equal(last, 200);
  const still = new FreeMiddle();
  still.free = PANEL;
  assert.equal(still.frame(WIDTH_PX, HEIGHT_PX, 1 / 60, true).x, 200);
});

test("the followed person is drawn in the middle of the free part; a map that was dragged stays where it is", () => {
  const projection = (): Map2dProjection => ({ center: { x: 0, z: 0 }, pxPerM: 50, widthPx: WIDTH_PX, heightPx: HEIGHT_PX, dpr: 1 }), me = { x: 10, z: 20 };
  const output = projection();
  writeMap2dFollowProjection(output, projection(), true, me, { x: 200, y: -50 });
  // On the screen: middle of the map + (person - centre) * scale.
  assert.equal(WIDTH_PX / 2 + (me.x - output.center.x) * 50, 700);
  assert.equal(HEIGHT_PX / 2 + (me.z - output.center.z) * 50, 250);
  writeMap2dFollowProjection(output, projection(), false, me, { x: 200, y: -50 });
  assert.deepEqual(output.center, { x: 0, z: 0 });
});
