import assert from "node:assert/strict";
import test from "node:test";
import { projectSpriteUv, spriteProjection } from "./spriteProjection.ts";

const bounds = { minX: -0.5, maxX: 0.5, height: 1, minZ: -0.25, maxZ: 0.25 };

test("the front foot maps to the sprite's bottom corners and the back top edge to its top", () => {
  const p = spriteProjection(bounds, 1 / 1.25); // sprite 1 m wide, 1.25 m tall: 0.25 m of top shows
  assert.deepEqual(projectSpriteUv(p, -0.5, 0, 0.25), [0, 0]);
  assert.deepEqual(projectSpriteUv(p, 0.5, 1, -0.25), [1, 1]);
  assert.deepEqual(projectSpriteUv(p, 0, 1, 0.25), [0.5, 0.8], "the front top edge sits under the visible top");
});

test("a sprite no taller than the model is a straight front view", () => {
  const p = spriteProjection(bounds, 1.5);
  assert.equal(p.tilt, 0);
  assert.deepEqual(projectSpriteUv(p, 0, 0.5, -0.25), [0.5, 0.5]);
});

test("each face takes the view that looks at it: front view 0, back view 2, sides 1 and 3, top view 0", async () => {
  const { atlasSpriteUvs } = await import("./spriteProjection.ts");
  const views = [{ widthPx: 10, heightPx: 10 }, { widthPx: 10, heightPx: 10 }, { widthPx: 10, heightPx: 10 }, { widthPx: 10, heightPx: 10 }];
  // One vertex per face direction at the centre of a unit cube's faces: +z, -z, +x, -x, +y.
  const positions = [0, 0.5, 0.5, 0, 0.5, -0.5, 0.5, 0.5, 0, -0.5, 0.5, 0, 0, 1, 0];
  const normals = [0, 0, 1, 0, 0, -1, 1, 0, 0, -1, 0, 0, 0, 1, 0];
  const uv = atlasSpriteUvs(positions, normals, views);
  const slot = (i: number) => Math.floor(uv[i * 2]! * 4);
  assert.deepEqual([0, 1, 2, 3, 4].map(slot), [0, 2, 3, 1, 0]);
  const single = atlasSpriteUvs(positions, normals, [views[0]!]);
  assert.equal(single[2], -1, "with one view the back gets no sprite");
});
