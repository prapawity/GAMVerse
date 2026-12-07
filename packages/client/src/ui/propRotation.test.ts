import assert from "node:assert/strict";
import test from "node:test";
import { rotatedPropElevation } from "./propRotation";

test("a floor chair turned next to a desk stays on the floor", () => {
  assert.equal(rotatedPropElevation(0, { elevation: 0.75 }), 0);
  assert.equal(rotatedPropElevation(undefined, null), 0);
});

test("a prop on a table stays on it, and the turn is refused when it no longer fits", () => {
  assert.equal(rotatedPropElevation(0.75, { elevation: 0.75 }), 0.75);
  assert.equal(rotatedPropElevation(0.75, null), null);
});
