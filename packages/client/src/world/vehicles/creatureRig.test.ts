import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { TRANSPORTERS } from "@gammyverse/shared";
import { createCreatureRig, CreatureMountAnimations } from "./creatureRig";

test("all creature rigs articulate independent clones while sharing geometry", () => {
  for (const { id } of TRANSPORTERS) {
    const first = createCreatureRig(id), second = createCreatureRig(id);
    const meshes: THREE.Mesh[] = [], other: THREE.Mesh[] = [];
    first.traverse(object => { if (object instanceof THREE.Mesh) meshes.push(object); });
    second.traverse(object => { if (object instanceof THREE.Mesh) other.push(object); });
    assert.ok(meshes.length > 4, id);
    meshes.forEach((mesh, index) => {
      assert.notEqual(mesh, other[index]);
      assert.equal(mesh.geometry, other[index]!.geometry);
      assert.equal(mesh.material, other[index]!.material);
    });
    const animate = new CreatureMountAnimations();
    animate.update(first, "rider", id, 0, 0, 0.02, true, true);
    animate.update(first, "rider", id, 0, 0.15, 0.02, true, true);
    assert.ok(first.children.some(child => Math.hypot(child.rotation.x, child.rotation.y, child.rotation.z) > 0.001), id);
    assert.ok(second.children.every(child => Math.hypot(child.rotation.x, child.rotation.y, child.rotation.z) === 0), id);
  }
});

test("a blocked rider idles and disabling animation restores the neutral rig", () => {
  const rig = createCreatureRig("mount-horse"), animate = new CreatureMountAnimations();
  animate.update(rig, "rider", "mount-horse", 0, 0, 0.05, true, true);
  animate.update(rig, "rider", "mount-horse", 0, 0.1, 0.05, true, true);
  const before = JSON.stringify(rig.children.map(child => child.matrix.toArray()));
  for (let frame = 0; frame < 60; frame++) animate.update(rig, "rider", "mount-horse", 0, 0.1, 0.05, true, true);
  assert.notEqual(JSON.stringify(rig.children.map(child => child.matrix.toArray())), before);
  const saddle = animate.update(rig, "rider", "mount-horse", 0, 0.1, 0.05, false, false);
  assert.equal(saddle, 0);
  assert.ok(rig.children.every(child => Math.hypot(child.rotation.x, child.rotation.y, child.rotation.z) === 0 && child.position.length() === 0));
});
