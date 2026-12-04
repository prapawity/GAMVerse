import assert from "node:assert/strict";
import { test } from "node:test";
import { roomPropDefinition } from "@gammyverse/shared";
import { isFlatGroundProp, isWalkOnPlatform, smallPropEmphasis } from "./map2dPropLayering";

test("rugs and floor tiles are ground cover, desks and tabletop items are not", () => {
  assert.equal(isFlatGroundProp(roomPropDefinition("external-pixel-modern-office-pixel-modern-office-floor-tile-carpet-01352f6c")), true);
  assert.equal(isFlatGroundProp(roomPropDefinition("ship-rug-round")), true);
  assert.equal(isFlatGroundProp(roomPropDefinition("external-pixel-modern-office-pixel-modern-office-desk-l-shaped-e63b68bc")), false);
  assert.equal(isFlatGroundProp(roomPropDefinition("ship-sticky-pad"), 0.75), false, "a flat item on a desk stays with the desk");
});

test("small props draw larger in 2D, furniture keeps its size", () => {
  assert.equal(smallPropEmphasis(roomPropDefinition("ship-coffee-mug")), 1.4);
  assert.equal(smallPropEmphasis(roomPropDefinition("ship-dining-table")), 1);
});

test("a stage is a walk-on platform drawn as ground; a desk is not", () => {
  assert.equal(isWalkOnPlatform(roomPropDefinition("office-townhall-stage")), true);
  assert.equal(isWalkOnPlatform(roomPropDefinition("external-pixel-modern-office-pixel-modern-office-desk-l-shaped-e63b68bc")), false);
});
