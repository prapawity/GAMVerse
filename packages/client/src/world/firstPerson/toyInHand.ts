import * as THREE from "three";
import { weaponAction, type KenneyBlasterId, type PersonLook } from "@gammyverse/shared";
import { createArtMaterial } from "../../assets/voxelArt/artMaterial";
import { ArtTexture } from "../../assets/voxelArt/artTexture";
import type { BlasterModels } from "../weapons/blasterModels";
import { firstPersonWeaponPose } from "../weapons/firstPersonWeaponPose";
import { mountWeaponAtGrip } from "../weapons/weaponGrip";
import { armGeometry, HANDS_SCALE } from "./hands";

const FLASH_MS = 65, MIN_SHOT_PAUSE_MS = 240, AIM_NEAR_M = 0.05, RANGE_MARGIN_M = 0.05, BODY_HALF_DEPTH_M = 0.45;
/** Where a shot leaves the toy, seen from the eyes. */
const MUZZLE = new THREE.Vector3(0.28, -0.2, -1.12);
const RAD = Math.PI / 180;

/** `end` is where the shot is seen to land. `reachedTo` goes on into the middle of the person who was hit: the server asks whether the way passes that middle. */
export type Shot = { start: THREE.Vector3; end: THREE.Vector3; reachedTo: THREE.Vector3; hit: THREE.Intersection | null; targetId?: string; kind: string };

/** The toy in the right hand, with its arm: only there after the person took one from the toy box. */
export class ToyInHand {
  readonly root = new THREE.Group();
  private readonly grip = new THREE.Group();
  private readonly model = new THREE.Group();
  private readonly flash = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.2), new THREE.MeshBasicMaterial({ color: 0xffb703 }));
  private readonly texture = new ArtTexture(64, 1);
  private readonly material = createArtMaterial(this.texture);
  private readonly aim = new THREE.Raycaster();
  private arm: THREE.Mesh | null = null;
  private look: PersonLook | null = null;
  private id: KenneyBlasterId | "" = "";
  private recoilUntilMs = 0;
  private flashUntilMs = 0;
  private lastShotAtMs = 0;

  constructor(private readonly models: BlasterModels) {
    this.root.name = "Toy in the hand";
    this.root.scale.setScalar(HANDS_SCALE);
    this.grip.add(this.model);
    this.flash.position.copy(MUZZLE);
    this.flash.visible = false;
    this.root.add(this.grip, this.flash);
    this.root.visible = false;
  }

  wear(look: PersonLook): void {
    if (this.look === look) return;
    this.look = look;
    this.arm?.geometry.dispose();
    this.arm?.removeFromParent();
    this.arm = new THREE.Mesh(armGeometry(look, 1, this.texture), this.material);
    this.arm.frustumCulled = false;
    // The arm comes up from below the right edge to the grip.
    this.arm.quaternion.setFromEuler(new THREE.Euler(128 * RAD, 24 * RAD, 0, "YXZ")).multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.PI));
    this.grip.add(this.arm);
  }

  take(id: KenneyBlasterId | ""): void {
    if (this.id === id) return;
    this.id = id;
    this.model.clear();
    if (!id) return;
    void this.models.copy(id).then((model) => {
      if (this.id !== id) return;
      mountWeaponAtGrip(model, id);
      this.model.add(model);
    }).catch((error: unknown) => { if (this.id === id) this.id = ""; console.warn(`Could not load toy ${id}.`, error); });
  }

  frame(nowMs: number, visible: boolean): void {
    this.root.visible = visible && this.id !== "";
    const pose = firstPersonWeaponPose(weaponAction(this.id).kind, this.recoilUntilMs - nowMs);
    this.grip.position.set(pose.position.x, pose.position.y, pose.position.z);
    this.grip.rotation.set(pose.rotation.x, pose.rotation.y, pose.rotation.z);
    this.flash.visible = this.root.visible && this.flashUntilMs > nowMs;
  }

  /**
   * Aims from the middle of the picture, where the dot is, and measures the way from the toy itself, as the server does.
   * Null while the toy still rests. The server decides whether anybody was hit.
   */
  play(camera: THREE.Camera, nowMs: number, scenery: THREE.Object3D, people: ReadonlyMap<string, THREE.Object3D>, ownId: string | null): Shot | null {
    const action = weaponAction(this.id);
    if (!this.id || nowMs - this.lastShotAtMs < Math.max(MIN_SHOT_PAUSE_MS, action.cooldownMs)) return null;
    this.lastShotAtMs = nowMs;
    this.recoilUntilMs = nowMs + firstPersonWeaponPose(action.kind, 0).durationMs;
    this.flashUntilMs = action.kind === "blaster" ? nowMs + FLASH_MS : 0;
    camera.updateMatrixWorld(true);
    const start = camera.localToWorld(MUZZLE.clone()), others = [...people].filter(([id]) => id !== ownId);
    this.aim.camera = camera;
    this.aim.setFromCamera(new THREE.Vector2(0, 0), camera);
    this.aim.near = AIM_NEAR_M;
    this.aim.far = action.rangeM;
    const hit = this.aim.intersectObjects([scenery, ...others.map(([, person]) => person)], true).find((entry) => canBeHit(entry.object, scenery)) ?? null;
    const aimed = hit?.point.clone() ?? this.aim.ray.at(action.rangeM, new THREE.Vector3()), way = aimed.clone().sub(start), reach = action.rangeM - RANGE_MARGIN_M;
    const tooFar = way.length() > reach, end = tooFar ? start.clone().add(way.setLength(reach)) : aimed;
    const targetId = hit && !tooFar ? others.find(([, person]) => isPartOf(hit.object, person))?.[0] : undefined;
    const length = end.distanceTo(start), reachedTo = targetId ? start.clone().lerp(end, Math.min(reach, length + BODY_HALF_DEPTH_M) / length) : end;
    return { start, end, reachedTo, hit, kind: action.kind, ...(targetId ? { targetId } : {}) };
  }

  dispose(): void {
    this.take("");
    this.arm?.geometry.dispose();
    this.flash.geometry.dispose();
    this.flash.material.dispose();
    this.material.dispose();
    this.texture.texture.dispose();
    this.root.removeFromParent();
  }
}

function isPartOf(object: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let node: THREE.Object3D | null = object; node; node = node.parent) if (node === root) return true;
  return false;
}

/** Floors do not stop a shot, and neither does anything hidden: a ray still visits hidden children. */
function canBeHit(object: THREE.Object3D, scenery: THREE.Object3D): boolean {
  for (let node: THREE.Object3D | null = object; node && node !== scenery; node = node.parent) if (!node.visible || node.userData.blasterSurface === "floor") return false;
  return true;
}
