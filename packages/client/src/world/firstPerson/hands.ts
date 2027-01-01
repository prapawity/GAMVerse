import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ART_VOXELS_PER_M, gridFaces, type PersonLook } from "@gammyverse/shared";
import { artGeometry } from "../../assets/voxelArt/artGeometry";
import { modelShape } from "../../assets/voxelArt/modelShape";
import { createArtMaterial } from "../../assets/voxelArt/artMaterial";
import { ArtTexture } from "../../assets/voxelArt/artTexture";
import { viewArm, VIEW_PALM } from "./armShape";
import { fitHands, handPair, mixHands, type HandPair, type HandPlace, type HandsActivity } from "./handPose";

/** The hands are drawn small and near, which looks the same and keeps them out of walls and tables. */
export const HANDS_SCALE = 0.4;
/** Time in which the hands take up a new pose. */
const TAKE_UP_S = 0.12;
const TEXTURE_PX = 128, METRE = 1 / ART_VOXELS_PER_M;
const RAD = Math.PI / 180;
/** Where the hands wait below the picture until the glide is over. */
const BELOW_M = 0.42;

/** Arms in one set of clothes with their picture. New clothes get a new one, so that pictures of old ones do not pile up. */
export class ArmArt {
  private readonly texture = new ArtTexture(TEXTURE_PX, 1);
  private readonly material = createArtMaterial(this.texture);
  private readonly meshes: THREE.Mesh[] = [];

  arm(look: PersonLook, side: -1 | 1): THREE.Mesh {
    const mesh = new THREE.Mesh(armGeometry(look, side, this.texture), this.material);
    mesh.frustumCulled = false;
    this.meshes.push(mesh);
    return mesh;
  }

  dispose(): void {
    for (const mesh of this.meshes) { mesh.geometry.dispose(); mesh.removeFromParent(); }
    this.material.dispose();
    this.texture.texture.dispose();
  }
}

/** The own two arms in front of the eyes, made of the same cubes as the figure, and what the right hand holds. */
export class FirstPersonHands {
  readonly root = new THREE.Group();
  private readonly left = new THREE.Group();
  private readonly right = new THREE.Group();
  /** The palm of the right hand, always upright: x to the right, y up, the front of a thing (+z) away from the eyes. */
  private readonly palm = new THREE.Group();
  private art: ArmArt | null = null;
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
    this.takeOff();
    this.art = new ArmArt();
    for (const [group, side] of [[this.left, -1], [this.right, 1]] as const) group.add(this.art.arm(look, side));
  }
  private takeOff(): void { this.art?.dispose(); this.art = null; for (const group of [this.left, this.right]) group.clear(); }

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

  /** `rightHand` false while something else moves the right arm, like a toy. `sunk` while one looks where no hands would be. */
  frame({ activity, seconds, deltaS, aspect, still, visible, sunk = false, rightHand, pose }: { activity: HandsActivity; seconds: number; deltaS: number; aspect: number; still: boolean; visible: boolean; sunk?: boolean; rightHand: boolean; pose?: HandPair }): void {
    this.root.visible = visible;
    if (!visible) { this.shown = null; return; }
    const place = fitHands(pose ?? handPair({ ...activity, holding: this.holding }, seconds, still), aspect), wanted = sunk ? lowered(place) : place;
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
    this.takeOff();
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
  const [px, py, pz] = VIEW_PALM, place = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, "ZXY"), at = new THREE.Vector3(), size = new THREE.Vector3();
  const pieces = viewArm(look, side).map(({ grid, size: [w, h, d], hinge: [x, y, z], turn: [bend, aside] }) => {
    // The grid's upper middle goes to its hinge; a part hangs from there. Grids are already in the middle of x and z.
    const piece = artGeometry(modelShape(gridFaces(grid, { underside: true })), texture).translate(0, -grid.ny * METRE, 0);
    return piece.applyMatrix4(place.compose(at.set(x - px, y - py, z - pz).multiplyScalar(METRE), turn.setFromEuler(euler.set(bend * RAD, 0, aside * RAD)), size.set(w / grid.nx, h / grid.ny, d / grid.nz)));
  });
  const geometry = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  geometry.computeBoundingSphere();
  return geometry;
}
