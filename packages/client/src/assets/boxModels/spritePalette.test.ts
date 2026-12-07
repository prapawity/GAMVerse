import assert from "node:assert/strict";
import test from "node:test";
import { spritePalette } from "./spritePalette.ts";

function image(pixels: Array<[number, number, number, number, number]>) {
  const total = pixels.reduce((n, p) => n + p[4], 0);
  const data = new Uint8Array(total * 4);
  let i = 0;
  for (const [r, g, b, a, n] of pixels) for (let k = 0; k < n; k += 1) { data.set([r, g, b, a], i); i += 4; }
  return { width: total, height: 1, data };
}

test("main and second are the most common shades; outlines and transparency are ignored", () => {
  const palette = spritePalette(image([[0, 0, 0, 255, 500], [255, 0, 255, 0, 500], [200, 150, 100, 255, 60], [40, 120, 200, 255, 30], [230, 30, 30, 255, 5], [120, 120, 120, 255, 8]]));
  assert.deepEqual(palette, ["#c89664", "#2878c8", "#e61e1e"]);
});

test("a sprite with no colour has no palette", () => {
  assert.equal(spritePalette(image([[0, 0, 0, 0, 10]])), undefined);
});
