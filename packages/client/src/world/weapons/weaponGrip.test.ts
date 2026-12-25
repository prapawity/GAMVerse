import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { KENNEY_BLASTER_IDS } from "@gammyverse/shared";
import { boxModelFor, createBoxModelObject } from "../../assets/boxModels/boxModels";
import { mountWeaponAtGrip, mountWeaponInHand } from "./weaponGrip";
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

test("every weapon lies in the hand of a figure at its real size and points forward", () => {
  for (const id of KENNEY_BLASTER_IDS) {
    const hand = new THREE.Group(), model = createBoxModelObject(boxModelFor(id)!), boundsOf = (object: THREE.Object3D) => { object.updateMatrixWorld(true); return new THREE.Box3().setFromObject(object); };
    const size = boundsOf(model).getSize(new THREE.Vector3());
    mountWeaponInHand(model, id);
    hand.add(model);
    const held = boundsOf(hand);
    assert.ok(held.containsPoint(new THREE.Vector3()), `${id} is beside the hand: ${JSON.stringify(held)}`);
    assert.ok(held.getSize(new THREE.Vector3()).distanceTo(size) < 1e-6, id);
    assert.ok(held.max.z > -held.min.z, `${id} points backward`);
  }
});
