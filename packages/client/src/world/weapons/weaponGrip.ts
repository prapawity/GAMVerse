import * as THREE from "three";
import { weaponAction } from "@gammyverse/shared";
import { firstPersonWeaponPose } from "./firstPersonWeaponPose";

/** Position a voxel weapon so its authored grip is at its parent group's origin. */
export function mountWeaponAtGrip(model: THREE.Object3D, weaponId: string): void {
  const kind = weaponAction(weaponId).kind;
  const pose = firstPersonWeaponPose(kind, 0);
  const grip = kind === "blaster" ? new THREE.Vector3(0, 0.06, 0.06)
    : kind === "bow" ? new THREE.Vector3(0, 0.105, 0)
    : new THREE.Vector3(0, 0.11, weaponId.startsWith("weapon-saber-") ? 0.08 : 0.09);
  model.position.set(0, 0, 0);
  model.scale.setScalar(0.9);
  model.rotation.set(pose.model.pitch, pose.model.yaw, 0);
  model.updateMatrix();
  model.position.copy(grip.applyMatrix4(model.matrix).negate());
  model.updateMatrix();
}
