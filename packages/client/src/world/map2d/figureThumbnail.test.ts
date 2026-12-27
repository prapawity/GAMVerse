import assert from "node:assert/strict";
import test from "node:test";
import { visibleFigureBounds } from "./figureThumbnail";

test("preview framing keeps the outermost pixels of the head, hands and feet", () => {
  const bytes = new Uint8ClampedArray(8 * 10 * 4);
  assert.equal(visibleFigureBounds(8, 10, bytes), null);
  for (const [x, y] of [[3, 0], [1, 4], [6, 5], [4, 9]] as const) bytes[4 * (y * 8 + x) + 3] = 255;
  assert.deepEqual(visibleFigureBounds(8, 10, bytes), { left: 1, top: 0, right: 6, bottom: 9 });
});
