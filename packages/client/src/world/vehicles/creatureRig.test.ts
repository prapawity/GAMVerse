import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { TRANSPORTERS, isCreatureMount } from "@gammyverse/shared";
import { createCreatureRig, CreatureMountAnimations } from "./creatureRig";

test("all creature rigs articulate independent clones while sharing geometry", () => {
  for (const { id } of TRANSPORTERS.filter(t => isCreatureMount(t.id))) {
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

test("powered rigs rotate wheels and rotors while aircraft rise and land gradually", () => {
  for (const id of ["car-city-compact", "bike-dirt", "aircraft-helicopter"]) {
    const rig = createCreatureRig(id), animate = new CreatureMountAnimations();
    animate.update(rig, "pilot", id, 0, 0, .1, true, true);
    const parked = rig.children.map(child => child.matrix.toArray());
    const height = animate.update(rig, "pilot", id, 0, .2, .1, true, true);
    assert.notDeepEqual(rig.children.map(child => child.matrix.toArray()), parked, id);
    if(id === "aircraft-helicopter") {
      assert.ok(height > 0 && height < .25, "takeoff must blend instead of snapping to cruise height");
      let cruise = height;
      for(let i=1;i<15;i++)cruise=animate.update(rig,"pilot",id,0,.2+i*.2,.1,true,true);
      assert.ok(cruise > .5);
      const landing=animate.update(rig,"pilot",id,0,3,.1,true,true);
      assert.ok(landing > 0 && landing < cruise);
    }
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
