import assert from "node:assert/strict";
import { test } from "node:test";
import { roomPropDefinition } from "@gammyverse/shared";
import { isFlatGroundProp, isWalkOnPlatform, smallPropEmphasis } from "./map2dPropLayering";

test("rugs and floor tiles are ground cover, desks and tabletop items are not", () => {
  assert.equal(isFlatGroundProp(roomPropDefinition("vx-rug-border-navy")), true);
  assert.equal(isFlatGroundProp(roomPropDefinition("vx-rug-round-plum")), true);
  assert.equal(isFlatGroundProp(roomPropDefinition("vx-desk-dual-oak")), false);
  assert.equal(isFlatGroundProp(roomPropDefinition("vx-decor-photo-teal"), 0.75), false, "a flat item on a desk stays with the desk");
});

test("small props draw larger in 2D, furniture keeps its size", () => {
  assert.ok(smallPropEmphasis(roomPropDefinition("vx-appliance-kettle-white")) > 1.2);
  assert.equal(smallPropEmphasis({ width: 0.3, depth: 0.3 }), 1.4);
  assert.equal(smallPropEmphasis(roomPropDefinition("vx-dining-table-four-oak")), 1);
});

test("a stage is a walk-on platform drawn as ground; a desk is not", () => {
  assert.equal(isWalkOnPlatform(roomPropDefinition("office-townhall-stage")), true);
  assert.equal(isWalkOnPlatform(roomPropDefinition("vx-desk-dual-oak")), false);
});
