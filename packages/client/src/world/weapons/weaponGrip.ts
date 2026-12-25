import * as THREE from "three";
import { weaponAction } from "@gammyverse/shared";
import { firstPersonWeaponPose } from "./firstPersonWeaponPose";

const FIRST_PERSON_SCALE = 0.9;

/** Where a weapon is held, in metres of its model, whose barrel or blade points to -z. */
function gripOf(weaponId: string): THREE.Vector3 {
  const { kind } = weaponAction(weaponId);
  return kind === "blaster" ? new THREE.Vector3(0, 0.06, 0.06)
    : kind === "bow" ? new THREE.Vector3(0, 0.105, 0)
    : new THREE.Vector3(0, 0.11, weaponId.startsWith("weapon-saber-") ? 0.08 : 0.09);
}

function mount(model: THREE.Object3D, weaponId: string, scale: number, pitch: number, yaw: number): void {
  model.position.set(0, 0, 0);
  model.scale.setScalar(scale);
  model.rotation.set(pitch, yaw, 0);
  model.updateMatrix();
  model.position.copy(gripOf(weaponId).applyMatrix4(model.matrix).negate());
  model.updateMatrix();
}

/** Position a voxel weapon so its authored grip is at its parent group's origin. */
export function mountWeaponAtGrip(model: THREE.Object3D, weaponId: string): void {
  const { pitch, yaw } = firstPersonWeaponPose(weaponAction(weaponId).kind, 0).model;
  mount(model, weaponId, FIRST_PERSON_SCALE, pitch, yaw);
}

/** The same for the hand of a figure, which looks to +z. There a weapon is as large as every other model. */
export function mountWeaponInHand(model: THREE.Object3D, weaponId: string): void {
  mount(model, weaponId, 1, 0, Math.PI);
}
