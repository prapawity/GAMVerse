import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayoutProp } from "@gammyverse/shared";
import { beginMap2dPropMove, map2dPropMoveTarget, pickMap2dProp } from "./map2dPropEditing";

const prop = (id: string, x: number, width: number, depth: number, rotation = 0): RoomLayoutProp =>
  ({ id, asset: "ship-cargo-crate", x, z: 0, width, depth, rotation, collision: true });

test("a click picks the smallest prop under the pointer, so a lamp on a desk wins over the desk", () => {
  const desk = prop("desk", 0, 2, 1), lamp = prop("lamp", 0.5, 0.3, 0.3);
  assert.equal(pickMap2dProp([desk, lamp], { x: 0.5, z: 0 })?.id, "lamp");
  assert.equal(pickMap2dProp([desk, lamp], { x: -0.8, z: 0 })?.id, "desk");
  assert.equal(pickMap2dProp([desk, lamp], { x: 3, z: 0 }), null);
});
test("quarter-turned props are picked by their rotated footprint", () => {
  const bench = prop("bench", 0, 3, 0.5, Math.PI / 2);
  assert.equal(pickMap2dProp([bench], { x: 0, z: 1.2 })?.id, "bench");
  assert.equal(pickMap2dProp([bench], { x: 1.2, z: 0 }), null);
});

test("dragging a prop keeps the grab point under the pointer; empty map starts no move", () => {
  const desk = prop("desk", 4, 2, 1);
  const move = beginMap2dPropMove([desk], { x: 4.5, z: 0.2 });
  assert.equal(move?.id, "desk");
  assert.deepEqual(map2dPropMoveTarget(move!, { x: 10.5, z: 3.2 }), { x: 10, z: 3 });
  assert.equal(beginMap2dPropMove([desk], { x: 0, z: 0 }), null);
});

test("clicking the upper part of a tall sprite (north of its footprint) still picks it", () => {
  const crate = prop("crate", 0, 1, 1);
  assert.equal(pickMap2dProp([crate], { x: 0, z: -0.8 })?.id, "crate");
  assert.equal(pickMap2dProp([crate], { x: 0, z: 0.8 }), null, "south of the footprint is empty map");
});
