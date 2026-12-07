import assert from "node:assert/strict";
import test from "node:test";
import { prefersPixelSprite } from "./pixelSprites.ts";
import { boxModelFor } from "../boxModels/boxModels.ts";

test("ship props draw Codex's pixel sprite instead of their box model", () => {
  assert.equal(prefersPixelSprite("ship-nightstand"), true);
  assert.ok(boxModelFor("ship-nightstand"), "the box model stays as a fallback");
});

test("props without a ship sprite keep their box model", () => {
  assert.equal(prefersPixelSprite("ship-not-a-prop"), false);
  assert.equal(prefersPixelSprite("desk"), false);
});
