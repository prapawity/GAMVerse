import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { mountWeaponAtGrip } from "./weaponGrip";
import { firstPersonWeaponPose } from "./firstPersonWeaponPose";

test("weapon grips remain on the hand pivot through the whole swing", () => {
  for (const id of ["weapon-wado", "weapon-yoru", "weapon-saber-blue"]) {
    const pivot = new THREE.Group();
    const model = new THREE.Group();
    pivot.add(model);
    mountWeaponAtGrip(model, id);
    const grip = new THREE.Vector3(0, 0.11, id.includes("saber") ? 0.08 : 0.09);
    for (const remaining of [0, 87.5, 175, 262.5, 350]) {
      const pose = firstPersonWeaponPose("blade", remaining);
      pivot.position.set(pose.position.x, pose.position.y, pose.position.z);
      pivot.rotation.set(pose.rotation.x, pose.rotation.y, pose.rotation.z);
      pivot.updateMatrixWorld(true);
      const gripWorld = model.localToWorld(grip.clone());
      const handWorld = pivot.localToWorld(new THREE.Vector3());
      assert.ok(gripWorld.distanceTo(handWorld) < 1e-9, `${id} at ${remaining}ms`);
    }
  }
});
