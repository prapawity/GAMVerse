import assert from "node:assert/strict";
import test from "node:test";
import { isFloorOutsideMap } from "./mapBounds.js";

test("a painted floor must overlap the office interior even when other parts overhang", () => {
  const dimensions = { width: 202, depth: 210 };
  assert.equal(isFloorOutsideMap({ x: 0, z: 0, width: 230, depth: 3 }, dimensions), false);
  assert.equal(isFloorOutsideMap({ x: -109.395, z: 15.7, width: 3, depth: 0.3 }, dimensions), true);
  for (const sign of [-1, 1]) {
    assert.equal(isFloorOutsideMap({ x: sign * 102.5, z: 0, width: 3, depth: 0.3 }, dimensions), true, "touching an east or west edge has no overlap");
    assert.equal(isFloorOutsideMap({ x: sign * 102.49, z: 0, width: 3, depth: 0.3 }, dimensions), false);
    assert.equal(isFloorOutsideMap({ x: 0, z: sign * 106, width: 3, depth: 2 }, dimensions), true, "touching a north or south edge has no overlap");
    assert.equal(isFloorOutsideMap({ x: 0, z: sign * 105.99, width: 3, depth: 2 }, dimensions), false);
  }
});
