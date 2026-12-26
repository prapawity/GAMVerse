import assert from "node:assert/strict";
import test from "node:test";
import { Group, LineBasicMaterial, LineLoop, LineSegments, Sprite, SpriteMaterial } from "three";
import type { RoomLayout } from "@gammyverse/shared";
import { addCampusEditGuides } from "./campusEditGuides.js";

const sign = (text: string, height: number) => { const sprite = new Sprite(new SpriteMaterial()); sprite.name = text; sprite.scale.y = height; return sprite; };
test("edit guides retain line order, depth policy, labels and spawn height without changing overlay visibility", () => {
  const overlay = new Group(); overlay.visible = false;
  const layout: RoomLayout = { version: 1, zones: [], walls: [], doors: [], props: [], spawnPoint: { x: 5, z: -4 } };
  addCampusEditGuides(overlay, { width: 20, depth: 12 }, layout, (x, z) => (x + z) / 10, "Arrival", sign);
  assert.equal(overlay.visible, false);
  assert.equal(overlay.children.length, 6);
  assert.ok(overlay.children[0] instanceof LineSegments);
  assert.ok(overlay.children[1] instanceof LineSegments);
  const boundary = overlay.children[2] as LineLoop;
  assert.ok(boundary instanceof LineLoop);
  assert.equal((boundary.material as LineBasicMaterial).depthTest, true);
  assert.equal((boundary.material as LineBasicMaterial).depthWrite, false);
  assert.equal(boundary.renderOrder, 2);
  assert.equal(overlay.children[3]?.name, "20 m");
  assert.equal(overlay.children[4]?.name, "12 m");
  const marker = overlay.children[5] as Group;
  assert.equal(marker.name, "Default player spawn point");
  assert.deepEqual(marker.position.toArray(), [15, 0.1, 2]);
  assert.deepEqual(marker.children.map(child => child.type), ["Mesh", "Mesh", "Mesh", "Sprite"]);
  assert.equal(marker.children[3]?.name, "Arrival");
});
test("an older map without a spawn point keeps the marker at the map centre", () => {
  const overlay = new Group(), queried: unknown[] = [];
  addCampusEditGuides(overlay, { width: 20, depth: 12 }, null, (x, z) => { queried.push([x, z]); return 0; }, "Arrival", sign);
  assert.deepEqual(queried, [[0, 0]]);
  assert.deepEqual(overlay.children[5]?.position.toArray(), [10, 0, 6]);
});
