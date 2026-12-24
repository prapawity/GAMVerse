import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { VOXEL_PROPS } from "@gammyverse/shared";
import { BoxModelInstances } from "./boxModelInstances";

const CHAIR = "vx-chair-compact-wood-oak";
const at = (mesh: THREE.BatchedMesh, instance: number) => new THREE.Vector3().setFromMatrixPosition(mesh.getMatrixAt(instance, new THREE.Matrix4()));

test("all props share one mesh, and hiding, moving or removing one keeps the others", () => {
  const parent = new THREE.Group();
  const props = new BoxModelInstances(parent);
  const proxies = Array.from({ length: 40 }, (_, i) => props.add(i % 2 ? CHAIR : "vx-desk-computer-oak", new THREE.Vector3(i, 0, 0), 0, `prop-${i}`));
  const meshes = parent.children.filter((child) => child instanceof THREE.BatchedMesh) as THREE.BatchedMesh[];
  assert.equal(meshes.length, 1, "one draw call for two kinds of furniture");
  const mesh = meshes[0]!;
  assert.equal(mesh.instanceCount, 40);
  proxies[3]!.visible = false;
  assert.equal(proxies[3]!.visible, false);
  assert.deepEqual([mesh.getVisibleAt(3), mesh.getVisibleAt(4)], [false, true]);
  proxies[0]!.release();
  proxies[0]!.release();
  assert.equal(mesh.instanceCount, 39);
  assert.equal(props.count(), 39, "a second release changes nothing");
  proxies[10]!.position.x = 99;
  (proxies[10]!.userData.syncInstance as () => void)();
  assert.equal(at(mesh, 10).x, 99, "moving the proxy moves its instance");
  assert.equal(at(mesh, 11).x, 11);
  props.dispose();
  assert.equal(parent.children.includes(mesh), false);
  assert.doesNotThrow(() => { proxies[5]!.visible = false; proxies[6]!.release(); }, "a late release after dispose is harmless");
});

test("the batch grows with the office: many kinds and many copies keep their places", () => {
  const parent = new THREE.Group();
  const props = new BoxModelInstances(parent);
  const kinds = VOXEL_PROPS.filter((_, i) => i % 9 === 0).map((def) => def.asset);
  for (let i = 0; i < 700; i += 1) props.add(kinds[i % kinds.length]!, new THREE.Vector3(i, 0, -i), 0, `p${i}`);
  const mesh = parent.children.find((child) => child instanceof THREE.BatchedMesh) as THREE.BatchedMesh;
  assert.equal(mesh.instanceCount, 700);
  for (const i of [0, 255, 256, 699]) assert.deepEqual(at(mesh, i).toArray(), [i, 0, -i]);
  const box = new THREE.Box3();
  mesh.getBoundingBoxAt(mesh.getGeometryIdAt(699), box);
  assert.ok(box.max.y > 0.05, "geometry added after growing is still there");
  props.dispose();
});
