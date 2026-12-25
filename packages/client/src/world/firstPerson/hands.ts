import * as THREE from "three";
import { ART_VOXELS_PER_M, gridFaces, type PersonLook } from "@gammyverse/shared";
import { artGeometry } from "../../assets/voxelArt/artGeometry";
import { createArtMaterial } from "../../assets/voxelArt/artMaterial";
import { ArtTexture } from "../../assets/voxelArt/artTexture";
import { viewArm, VIEW_PALM } from "./armShape";
import { fitHands, handPair, mixHands, type HandPair, type HandPlace, type HandsActivity } from "./handPose";

/** The hands are drawn small and near, which looks the same and keeps them out of walls and tables. */
export const HANDS_SCALE = 0.4;
/** Time in which the hands take up a new pose. */
const TAKE_UP_S = 0.09;
const TEXTURE_PX = 64, METRE = 1 / ART_VOXELS_PER_M;
const RAD = Math.PI / 180;
/** Where the hands wait below the picture until the glide is over. */
const BELOW_M = 0.22;

/** The own two arms in front of the eyes, made of the same cubes as the figure, and what the right hand holds. */
export class FirstPersonHands {
  readonly root = new THREE.Group();
  private readonly left = new THREE.Group();
  private readonly right = new THREE.Group();
  /** The palm of the right hand, always upright: x to the right, y up, the front of a thing (+z) away from the eyes. */
  private readonly palm = new THREE.Group();
  private readonly texture = new ArtTexture(TEXTURE_PX, 1);
  private readonly material = createArtMaterial(this.texture);
  private look: PersonLook | null = null;
  private held: THREE.Object3D | null = null;
  private shown: HandPair | null = null;
  private readonly euler = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly turned = new THREE.Quaternion();

  constructor() {
    this.root.name = "Own hands";
    this.root.scale.setScalar(HANDS_SCALE);
    this.root.add(this.left, this.right, this.palm);
    this.root.visible = false;
  }

  /** Skin, sleeve and cuff of the own person. */
  wear(look: PersonLook): void {
    if (this.look === look) return;
    this.look = look;
    for (const [group, side] of [[this.left, -1], [this.right, 1]] as const) {
      for (const child of [...group.children]) { (child as THREE.Mesh).geometry.dispose(); child.removeFromParent(); }
      const mesh = new THREE.Mesh(armGeometry(look, side, this.texture), this.material);
      mesh.frustumCulled = false;
      group.add(mesh);
    }
  }

  /**
   * The one place for whatever the hand holds. The origin of `thing` is the palm, its size is in metres, as for the
   * "held" bone of a figure. The caller keeps the thing: it is only taken out again, never thrown away here.
   */
  hold(thing: THREE.Object3D | null): void {
    if (this.held === thing) return;
    this.held?.removeFromParent();
    this.held = thing;
    if (thing) this.palm.add(thing);
  }
  get holding(): boolean { return this.held !== null; }

  /** `rightHand` false while something else moves the right arm, like a toy. */
  frame({ activity, seconds, deltaS, aspect, still, visible, rightHand }: { activity: HandsActivity; seconds: number; deltaS: number; aspect: number; still: boolean; visible: boolean; rightHand: boolean }): void {
    this.root.visible = visible;
    if (!visible) { this.shown = null; return; }
    const wanted = fitHands(handPair({ ...activity, holding: this.holding }, seconds, still), aspect);
    // They come up from below instead of popping into the picture.
    this.shown = still ? wanted : mixHands(this.shown ?? lowered(wanted), wanted, 1 - Math.exp(-Math.max(0, deltaS) / TAKE_UP_S));
    this.put(this.left, this.shown.left);
    this.put(this.right, this.shown.right);
    this.right.visible = this.palm.visible = rightHand;
    this.palm.position.copy(this.right.position);
    this.palm.rotation.set(0, Math.PI + this.shown.right.turn * RAD, -this.shown.right.tilt * RAD);
  }

  dispose(): void {
    this.hold(null);
    for (const group of [this.left, this.right]) for (const child of group.children) (child as THREE.Mesh).geometry.dispose();
    this.material.dispose();
    this.texture.texture.dispose();
    this.root.removeFromParent();
  }

  private put(arm: THREE.Group, { x, y, z, lift, turn, tilt }: HandPlace): void {
    arm.position.set(x, y, z);
    arm.quaternion.setFromEuler(this.euler.set(lift * RAD, turn * RAD, tilt * RAD)).multiply(this.turned.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.PI));
  }
}

const lowered = (pair: HandPair): HandPair => ({ left: { ...pair.left, y: pair.left.y - BELOW_M }, right: { ...pair.right, y: pair.right.y - BELOW_M } });

/** The whole arm with its palm at the origin; the thumb points to the middle of the picture. */
export function armGeometry(look: PersonLook, side: -1 | 1, texture: ArtTexture): THREE.BufferGeometry {
  const grid = viewArm(look, side), [x, y, z] = VIEW_PALM;
  const geometry = artGeometry(gridFaces(grid, { underside: true }), texture).translate(-x * METRE, -y * METRE, -z * METRE);
  geometry.computeBoundingSphere();
  return geometry;
}
