import assert from "node:assert/strict";
import test from "node:test";
import { headSquare } from "./artSprites";

test("the head of a standing figure fills a square from the top, with a little air", () => {
  const { x, y, side } = headSquare(20, 40);
  assert.ok(side >= 20 && side < 28 && y < 0);
  assert.equal(x, Math.round((20 - side) / 2));
  assert.ok(y + side < 40, "the legs are left out");
});
