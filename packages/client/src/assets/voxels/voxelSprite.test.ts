import assert from "node:assert/strict";
import test from "node:test";
import { carveVoxels } from "./voxelCarve.ts";
import { renderVoxelSprite } from "./voxelSprite.ts";
import type { RgbaImage } from "../pixelSprites/pixelSpriteCleanup.ts";

const solidView = (width: number, height: number, rgb: [number, number, number]): RgbaImage => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) data.set([...rgb, 255], i * 4);
  return { width, height, data };
};

test("a 4 wide, 2 deep, 6 tall box renders as front plus half-depth top, outlined", () => {
  const d = { nx: 4, ny: 6, nz: 2 };
  const views = { front: solidView(4, 6, [200, 0, 0]), side: solidView(2, 6, [0, 200, 0]), top: solidView(4, 2, [0, 0, 200]) };
  const sprite = renderVoxelSprite(views, d, carveVoxels(views, d), 0, 32);
  assert.equal(sprite.width, 4 + 2, "one pixel per voxel plus outline");
  assert.equal(sprite.height, 6 + 1 + 2, "front height + top depth/2 + outline");
  const pixel = (x: number, y: number) => [...sprite.data.subarray((y * sprite.width + x) * 4, (y * sprite.width + x) * 4 + 3)];
  assert.deepEqual(pixel(2, 1), [0, 0, 200], "top row shows the top view");
  assert.ok(pixel(2, sprite.height - 2)[0]! > 100, "bottom rows show the shaded front view");
  assert.equal(sprite.groundOffsetM, 1 / 32, "front edge is half the depth from the centre");
});

test("a quarter turn swaps width and depth, as in 3D", () => {
  const d = { nx: 4, ny: 2, nz: 2 };
  const views = { front: solidView(4, 2, [200, 0, 0]), side: solidView(2, 2, [0, 200, 0]), top: solidView(4, 2, [0, 0, 200]) };
  const solid = carveVoxels(views, d);
  assert.equal(renderVoxelSprite(views, d, solid, 1, 32).width, 2 + 2);
  assert.equal(renderVoxelSprite(views, d, solid, 2, 32).width, 4 + 2);
});
