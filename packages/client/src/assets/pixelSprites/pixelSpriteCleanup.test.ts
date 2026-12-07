import assert from "node:assert/strict";
import test from "node:test";
import { cleanPixelSprite, findScreenRect, isKeyBackground, PIXEL_SPRITE_PX_PER_M, type RgbaImage } from "./pixelSpriteCleanup.ts";

/** Magenta canvas with a solid square of `colour` drawn as 6x6 "fake" pixels. */
function fakeSprite(size: number, block: number, colour: [number, number, number]): RgbaImage {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i += 1) data.set([255, 0, 255, 255], i * 4);
  const start = size / 4, end = start + block * 4;
  for (let y = start; y < end; y += 1) for (let x = start; x < end; x += 1) data.set([...colour, 255], (y * size + x) * 4);
  return { width: size, height: size, data };
}

test("magenta and its pink fringe count as background, real colours do not", () => {
  assert.ok(isKeyBackground(255, 0, 255));
  assert.ok(isKeyBackground(230, 60, 220));
  assert.ok(!isKeyBackground(200, 90, 60), "terracotta pot stays");
  assert.ok(!isKeyBackground(120, 160, 60), "leaf green stays");
});

test("clean-up trims the background and lands on the game pixel grid", () => {
  const out = cleanPixelSprite(fakeSprite(96, 6, [150, 90, 40]), 0.5);
  assert.equal(out.height, 0.5 * PIXEL_SPRITE_PX_PER_M, "sized by real height");
  assert.equal(out.height, out.width, "square stays square");
  for (let o = 0; o < out.data.length; o += 4) {
    assert.equal(out.data[o + 3], 255, "no background left inside the trimmed sprite");
    assert.deepEqual([...out.data.subarray(o, o + 3)], [150, 90, 40], "flat colour survives resampling");
  }
});

test("cyan screen area is found for screen animation", () => {
  const image = fakeSprite(16, 2, [0, 255, 255]);
  assert.deepEqual(findScreenRect(image), { x: 4, y: 4, w: 8, h: 8 });
  assert.equal(findScreenRect(fakeSprite(16, 2, [150, 90, 40])), undefined);
});
