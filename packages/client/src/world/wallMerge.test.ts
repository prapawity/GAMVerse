import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { mergeWallGroups } from "./wallMerge";

test("a room's wall pieces merge into one mesh per shared material, keeping their positions", () => {
  const plaster = new THREE.MeshStandardMaterial(), trim = new THREE.MeshStandardMaterial();
  const wall = (x: number) => {
    const group = new THREE.Group();
    group.position.x = x;
    group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.2), plaster), new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 0.3), trim));
    return group;
  };
  const merged = mergeWallGroups([wall(0), wall(5), wall(10)]);
  assert.equal(merged.children.length, 2, "six pieces become two draw calls");
  const box = new THREE.Box3().setFromObject(merged);
  assert.ok(Math.abs(box.min.x + 0.5) < 1e-6 && Math.abs(box.max.x - 10.5) < 1e-6, "positions are baked in");
});
