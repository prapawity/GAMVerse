import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, InstancedMesh, MeshLambertMaterial } from "three";
import { disposeWorldObject } from "./disposeWorldObject";

test("scene cleanup releases instanced buffers as well as owned geometry and materials", () => {
  const geometry = new BoxGeometry(), material = new MeshLambertMaterial(), mesh = new InstancedMesh(geometry, material, 3);
  let instances = 0, geometries = 0, materials = 0;
  mesh.addEventListener("dispose", () => instances++);
  geometry.addEventListener("dispose", () => geometries++);
  material.addEventListener("dispose", () => materials++);
  disposeWorldObject(mesh);
  assert.deepEqual([instances, geometries, materials], [1, 1, 1]);
});

test("instance buffers are released even when geometry and materials belong to a shared cache", () => {
  const geometry = new BoxGeometry(), material = new MeshLambertMaterial(), mesh = new InstancedMesh(geometry, material, 3);
  mesh.userData.sharedRoomPropGeometry = true;
  mesh.userData.sharedRoomPropMaterials = true;
  let instances = 0, geometries = 0, materials = 0;
  mesh.addEventListener("dispose", () => instances++);
  geometry.addEventListener("dispose", () => geometries++);
  material.addEventListener("dispose", () => materials++);
  disposeWorldObject(mesh);
  assert.deepEqual([instances, geometries, materials], [1, 0, 0]);
  geometry.dispose(); material.dispose();
});
