import assert from "node:assert/strict";
import test from "node:test";
import { wallVisible, wallVisualBounds } from "./map2dWallVisibility";

test("offscreen wall culling keeps elevated faces that extend into the viewport", () => {
  const p = { center: { x: 0, z: 0 }, widthPx: 640, heightPx: 640, pxPerM: 64, dpr: 1 };
  assert.equal(wallVisible(wallVisualBounds(0, 0, 5, 0.2, 3), p), true);
  assert.equal(wallVisible(wallVisualBounds(30, 0, 5, 0.2, 3), p), false);
  assert.equal(wallVisible(wallVisualBounds(0, 7, 5, 0.2, 4), p), true, "wall top is visible above its offscreen base");
  assert.equal(wallVisible(wallVisualBounds(0, 11, 5, 0.2, 4), p), false);
});
