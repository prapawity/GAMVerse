import assert from "node:assert/strict";
import test from "node:test";
import { applyPalette, despeckle, medianCutPalette, reduceViewColours } from "./voxelPalette.ts";
import type { RgbaImage } from "../pixelSprites/pixelSpriteCleanup.ts";

function image(width: number, height: number, colour: (x: number, y: number) => [number, number, number]): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) data.set([...colour(x, y), 255], (y * width + x) * 4);
  return { width, height, data };
}
const colours = (img: RgbaImage) => new Set(Array.from({ length: img.width * img.height }, (_, i) => img.data.slice(i * 4, i * 4 + 3).join(",")));

test("a noisy gradient is reduced to at most the palette size", () => {
  const noisy = image(16, 16, (x, y) => [x * 16, y * 16, (x * y) % 256]);
  const reduced = applyPalette(noisy, medianCutPalette([noisy], 8));
  assert.ok(colours(reduced).size <= 8);
});

test("despeckle removes a lone pixel and keeps real edges", () => {
  const speck = image(5, 5, (x, y) => (x === 2 && y === 2 ? [255, 0, 0] : [0, 0, 255]));
  assert.deepEqual([...despeckle(speck).data.slice((2 * 5 + 2) * 4, (2 * 5 + 2) * 4 + 3)], [0, 0, 255]);
  const split = image(5, 5, x => (x < 2 ? [255, 0, 0] : [0, 0, 255]));
  assert.deepEqual(despeckle(split).data, split.data, "a two-colour edge is not a speck");
});

test("all views of one model share the same palette", () => {
  const views = { front: image(4, 4, () => [200, 100, 50]), side: image(4, 4, () => [205, 102, 52]) };
  const reduced = reduceViewColours(views, 1);
  assert.deepEqual([...reduced.front.data.slice(0, 3)], [...reduced.side.data.slice(0, 3)]);
});
