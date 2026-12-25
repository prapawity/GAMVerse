import assert from "node:assert/strict";
import { test } from "node:test";
import { roomPropDefinition, type RoomLayoutProp } from "@gammyverse/shared";
import { drawMap2dProp, spritesOfProps } from "./map2dPropDrawing";
import { hangsOutOfSight, isFlatGroundProp, isWalkOnPlatform } from "./map2dPropLayering";

test("rugs and floor tiles are ground cover, desks and tabletop items are not", () => {
  assert.equal(isFlatGroundProp(roomPropDefinition("vx-rug-border-navy")), true);
  assert.equal(isFlatGroundProp(roomPropDefinition("vx-rug-round-plum")), true);
  assert.equal(isFlatGroundProp(roomPropDefinition("vx-desk-dual-oak")), false);
  assert.equal(isFlatGroundProp(roomPropDefinition("vx-decor-photo-teal"), 0.75), false, "a flat item on a desk stays with the desk");
});

test("a stage is a walk-on platform drawn as ground; a desk is not", () => {
  assert.equal(isWalkOnPlatform(roomPropDefinition("office-townhall-stage")), true);
  assert.equal(isWalkOnPlatform(roomPropDefinition("vx-desk-dual-oak")), false);
});

test("a thing on the near wall or a side wall is left out, one on the far wall and a desk that faces away are drawn", () => {
  const thing = (asset: string, quarters: number): RoomLayoutProp => { const { width, depth } = roomPropDefinition(asset)!; return { id: asset, asset, x: 0, z: 0, width, depth, rotation: (quarters * Math.PI) / 2, elevation: 1 } as RoomLayoutProp; };
  const strokes = (prop: RoomLayoutProp) => {
    let count = 0;
    const ctx = new Proxy({} as CanvasRenderingContext2D, { get: () => () => { count += 1; }, set: () => true });
    drawMap2dProp(ctx, { center: { x: 0, z: 0 }, pxPerM: 64, widthPx: 800, heightPx: 600, dpr: 1 }, prop);
    return count;
  };
  // This picture has no model and was drawn as a rounded box.
  assert.ok(strokes(thing("office-wall-picture", 0)) > 0);
  for (const quarters of [1, 2, 3]) {
    assert.equal(strokes(thing("office-wall-picture", quarters)), 0, `${quarters} quarter turns`);
    assert.deepEqual(spritesOfProps([thing("gv-picture-leaf-white", quarters)], { x: 0, z: 0 }), [], `${quarters} quarter turns`);
  }
  assert.equal(spritesOfProps([thing("gv-picture-leaf-white", 0)], { x: 0, z: 0 }).length, 1);
  assert.equal(hangsOutOfSight({ rotation: Math.PI }, roomPropDefinition("vx-desk-dual-oak")), false);
});
