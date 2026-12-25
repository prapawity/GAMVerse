import assert from "node:assert/strict";
import test from "node:test";
import { ROOM_PROP_CATALOG, type RoomLayoutProp } from "@gammyverse/shared";
import { previewBoxes, SetPreview } from "./setPreview.js";

const thing = ROOM_PROP_CATALOG.find((item) => item.width !== item.depth && item.collision)!;
const prop = (more: Partial<RoomLayoutProp> = {}): RoomLayoutProp => ({ id: "a", asset: thing.asset, x: 2, z: 3, rotation: 0, collision: true, width: thing.width, depth: thing.depth, ...more });

test("every thing of a set is shown where it will stand and as large as it is", () => {
  const [straight, turned] = previewBoxes([prop(), prop({ rotation: Math.PI / 2 })]);
  assert.deepEqual([straight!.x, straight!.z, straight!.width, straight!.depth], [2, 3, thing.width, thing.depth]);
  assert.ok(Math.abs(turned!.width - thing.depth) < 0.01, "a turned thing takes its other side");
});

test("the preview turns red where the set does not fit and goes away with the set", () => {
  const preview = new SetPreview();
  assert.equal(preview.frame(() => ({ props: [prop(), prop({ id: "b", x: 4 })], refused: null }), { x: 0, z: 0 }, true), true);
  assert.equal(preview.group.children.length, 2);
  const color = () => (preview.group.children[0] as unknown as { material: { color: { getHexString(): string } } }).material.color.getHexString();
  const free = color();
  preview.frame(() => ({ props: [prop()], refused: "People come in here." }), { x: 0, z: 0 }, true);
  assert.notEqual(color(), free);
  assert.equal(preview.frame(() => null, { x: 0, z: 0 }, true), false);
  assert.equal(preview.group.visible, false);
});
