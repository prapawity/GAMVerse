import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { ART_VOXELS_PER_M } from "@gammyverse/shared";
import { buildFigureRig } from "../../assets/figures/figureRig";
import { FigureJoints } from "../../assets/figures/figureJoints";
import { setGhostModelOpacity } from "../people/ghostOpacity";
import { HORSE_ART_SCALE, HORSE_RIDER_ROOT_M, HORSE_SKELETON, horseParts } from "./horseFigure";
import { advanceHorseStride, horseBounceM, horsePose, horseRiderPose } from "./horseGait";
const HORSE_MIN_STRIDE_STEP_M = .0001;
let prototype: THREE.Group | undefined;
export function createHorseModel(): THREE.Group {
  if (!prototype) {
    prototype = buildFigureRig(HORSE_SKELETON, horseParts(), "Original chestnut horse");
    prototype.traverse(object => { if (object instanceof THREE.Mesh) object.userData.sharedKenneyAvatarResources = true; });
  }
  const model = clone(prototype) as THREE.Group;
  model.scale.setScalar(HORSE_ART_SCALE);
  return model;
}
type Mount = { model: THREE.Group; joints: FigureJoints<string>; phase: number; x: number; z: number };
const mounts = new WeakMap<THREE.Group, Mount>();
/** Mount position and the rider share one authoritative avatar root. Resources are reused, bones belong to each horse. */
export function showHorseMount(avatar: THREE.Group, riding: boolean, rotationOffsetRad: number, deltaS: number, still: boolean, ghost: boolean, rider?: THREE.Object3D): void {
  let mount = mounts.get(avatar);
  if (!riding) {
    if (mount) { setGhostModelOpacity(mount.model, false); mount.model.traverse(object => { if (object instanceof THREE.SkinnedMesh) object.skeleton.dispose(); }); mount.model.removeFromParent(); mounts.delete(avatar); }
    return;
  }
  if (!mount) {
    const model = createHorseModel();
    mount = { model, joints: new FigureJoints(model, Object.keys(HORSE_SKELETON), []), phase: 0, x: avatar.position.x, z: avatar.position.z };
    mounts.set(avatar, mount); avatar.add(model);
  }
  const distance = Math.hypot(avatar.position.x - mount.x, avatar.position.z - mount.z), moving = distance > HORSE_MIN_STRIDE_STEP_M;
  mount.x = avatar.position.x; mount.z = avatar.position.z;
  if (!still) mount.phase = advanceHorseStride(mount.phase, distance, deltaS);
  const phase = still ? 0 : mount.phase, bounce = horseBounceM(phase, moving && !still);
  const pose = horsePose(phase, moving && !still);
  for (const [name, joint] of Object.entries(pose)) mount.joints.pose(name, joint, 1);
  mount.model.position.y = -HORSE_RIDER_ROOT_M - bounce;
  mount.model.rotation.y = -rotationOffsetRad;
  avatar.position.y += bounce;
  setGhostModelOpacity(mount.model, ghost);
  if (rider?.userData.trueSize) {
    const seated = horseRiderPose(phase);
    for (const name of ["body", "legL", "legR", "shinL", "shinR"] as const) {
      const bone = rider.getObjectByName(name), turn = seated[name]?.turn;
      if (bone && turn) bone.rotation.set(...turn, "YXZ");
      if (name === "body" && bone) bone.position.y = -6 / ART_VOXELS_PER_M;
    }
  }
}
