import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { BoxModelInstances } from "./boxModelInstances";

test("props of one box model share one instanced mesh, and hiding or removing a prop keeps the others", () => {
  const parent = new THREE.Group();
  const instances = new BoxModelInstances(parent);
  const proxies = Array.from({ length: 40 }, (_, i) => instances.add("vx-chair-compact-wood-oak", new THREE.Vector3(i, 0, 0), 0, `chair-${i}`));
  const meshes = parent.children.filter((child) => child instanceof THREE.InstancedMesh) as THREE.InstancedMesh[];
  assert.equal(meshes.length, 1, "one draw call for forty chairs");
  assert.equal(meshes[0]!.count, 40);
  proxies[3]!.visible = false;
  const matrix = new THREE.Matrix4();
  meshes[0]!.getMatrixAt(3, matrix);
  assert.equal(new THREE.Vector3().setFromMatrixScale(matrix).x, 0, "hidden instance collapses");
  proxies[0]!.release();
  assert.equal(meshes[0]!.count, 39);
  assert.equal(instances.count(), 39);
  proxies[10]!.position.x = 99;
  (proxies[10]!.userData.syncInstance as () => void)();
  const moved = new THREE.Matrix4();
  const index = [...Array(39).keys()].find((i) => { meshes[0]!.getMatrixAt(i, moved); return new THREE.Vector3().setFromMatrixPosition(moved).x === 99; });
  assert.notEqual(index, undefined, "moving the proxy moves its instance");
  instances.dispose();
});
