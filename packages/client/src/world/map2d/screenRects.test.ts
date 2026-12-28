import assert from "node:assert/strict";
import { test } from "node:test";
import { areaOf, around, wholePixels, withoutOverlap, type PixelRect } from "./screenRects";

const screen: PixelRect = { left: 0, top: 0, right: 60, bottom: 40 };
/** How often each pixel of the screen is in one of the rectangles. */
const count = (rects: readonly PixelRect[]) => Array.from({ length: 60 * 40 }, (_, i) => rects.filter(({ left, top, right, bottom }) => i % 60 >= left && i % 60 < right && Math.floor(i / 60) >= top && Math.floor(i / 60) < bottom).length);
let seed = 7;
const random = (most: number) => { seed = (seed * 16807) % 2147483647; return seed % most; };

test("holes and what lies around them cover every pixel of the screen exactly once", () => {
  for (let round = 0; round < 60; round += 1) {
    const wanted = Array.from({ length: random(7) }, () => { const left = random(70) - 8, top = random(50) - 8; return { left, top, right: left + 1 + random(20), bottom: top + 1 + random(12) }; });
    const inside = wholePixels(wanted, screen), holes = withoutOverlap(inside), covered = count(holes);
    count(inside).forEach((times, i) => assert.ok(!times || covered[i] === 1, "a hole has got lost"));
    assert.ok(count([...holes, ...around(screen, holes)]).every((times) => times === 1), JSON.stringify(holes));
    assert.equal(areaOf(holes) + areaOf(around(screen, holes)), 60 * 40);
  }
});

test("a rectangle that grows by joining one also joins those that it passed before", () => {
  const joined = withoutOverlap([{ left: 0, top: 0, right: 2, bottom: 2 }, { left: 10, top: 0, right: 12, bottom: 12 }, { left: 1, top: 1, right: 11, bottom: 3 }]);
  assert.deepEqual(joined, [{ left: 0, top: 0, right: 12, bottom: 12 }]);
});

test("parts of a pixel count as a whole one, and nothing is outside of the screen", () => {
  assert.deepEqual(wholePixels([{ left: -3, top: 1.2, right: 4.1, bottom: 2.1 }, { left: 60, top: 0, right: 70, bottom: 9 }], screen), [{ left: 0, top: 1, right: 5, bottom: 3 }]);
});
