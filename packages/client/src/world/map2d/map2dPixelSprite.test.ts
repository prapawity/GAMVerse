import assert from "node:assert/strict";
import test from "node:test";
import { spriteFitScale } from "./map2dPixelSprite.ts";

test("a ship sprite is scaled to its footprint width, not drawn at its native size", () => {
  assert.equal(spriteFitScale({ widthPx: 64, pxPerM: 32 }, 1), 0.5, "a 2 m wide drawing on a 1 m footprint halves");
  assert.equal(spriteFitScale({ widthPx: 64, pxPerM: 32 }), 1);
});
