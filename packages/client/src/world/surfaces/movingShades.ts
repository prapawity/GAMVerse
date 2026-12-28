import * as THREE from "three";
import { SUN_DIRECTION } from "./paintedLight";

/** Just above paving and zone fills, below every outline. */
const LIFT_M = 0.022;
const SHADE_COLOUR = 0x2f2140;
/** Dark right under a thing, where it touches the ground; lighter where only the sun is blocked. */
const CONTACT_OPACITY = 0.6, SUN_OPACITY = 0.4;
/** At this height above the ground the contact shade has shrunk to its smallest. */
const FADE_HEIGHT_M = 1.2, SMALLEST = 0.45;
/** The share of the disc that is evenly dark before its edge gets soft. */
const CONTACT_CORE = 0, SUN_CORE = 0.55;
const TEXTURE_PX = 32, FIRST_CAPACITY = 32;
/** How far a shadow falls to the south-east for every metre of height. */
const FALL_X = -SUN_DIRECTION.x / SUN_DIRECTION.y, FALL_Z = -SUN_DIRECTION.z / SUN_DIRECTION.y;

/** Something that moves over the map, seen as a round-cornered block. */
export interface Shaded {
  x: number; z: number; groundM: number;
  /** Height of its lowest point above the ground, for a jump or a hovering vehicle. */
  aboveM: number;
  halfWidthM: number; halfLengthM: number; heightM: number;
  /** Turn around the vertical axis; matters only when width and length differ. */
  rotation: number;
}

/** Size of the contact shade: smaller in a jump, so that the jump reads as height. */
export const contactScale = (aboveM: number): number => 1 - (1 - SMALLEST) * Math.min(1, Math.max(0, aboveM) / FADE_HEIGHT_M);

/** Places a unit disc under a thing. */
export function contactMatrix(thing: Shaded, into: THREE.Matrix4): THREE.Matrix4 {
  const scale = contactScale(thing.aboveM), cos = Math.cos(thing.rotation), sin = Math.sin(thing.rotation), w = thing.halfWidthM * scale, l = thing.halfLengthM * scale;
  return into.set(w * cos, 0, l * sin, thing.x, 0, 1, 0, thing.groundM + LIFT_M, -w * sin, 0, l * cos, thing.z, 0, 0, 0, 1);
}

/** Places a unit disc where the thing keeps the sun off the ground: its outline, drawn out along the light. */
export function sunMatrix(thing: Shaded, into: THREE.Matrix4): THREE.Matrix4 {
  const cos = Math.cos(thing.rotation), sin = Math.sin(thing.rotation), w = thing.halfWidthM, l = thing.halfLengthM, half = thing.heightM / 2;
  const outX = FALL_X * half, outZ = FALL_Z * half;
  // The outline is an ellipse; stretching it along the light adds to its spread in that direction only.
  const xx = (w * cos) ** 2 + (l * sin) ** 2 + outX * outX, zz = (w * sin) ** 2 + (l * cos) ** 2 + outZ * outZ, xz = (l * l - w * w) * sin * cos + outX * outZ;
  const a = Math.sqrt(xx), b = xz / a, c = Math.sqrt(Math.max(0, zz - b * b)), middle = thing.aboveM + half;
  return into.set(a, 0, 0, thing.x + FALL_X * middle, 0, 1, 0, thing.groundM + LIFT_M, b, 0, c, thing.z + FALL_Z * middle, 0, 0, 0, 1);
}

function softDisc(core: number): THREE.DataTexture {
  const data = new Uint8Array(TEXTURE_PX * TEXTURE_PX * 4), middle = (TEXTURE_PX - 1) / 2;
  for (let y = 0; y < TEXTURE_PX; y += 1) for (let x = 0; x < TEXTURE_PX; x += 1) {
    const out = Math.min(1, Math.max(0, (Math.hypot(x - middle, y - middle) / middle - core) / (1 - core)));
    data.set([255, 255, 255, Math.round(255 * (1 - out * out))], (y * TEXTURE_PX + x) * 4);
  }
  const texture = new THREE.DataTexture(data, TEXTURE_PX, TEXTURE_PX);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** One draw call with any number of soft discs. */
class DiscLayer {
  private readonly texture: THREE.DataTexture;
  private readonly geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private readonly material: THREE.MeshBasicMaterial;
  private mesh: THREE.InstancedMesh;
  private used = 0;

  constructor(private readonly parent: THREE.Object3D, private readonly name: string, opacity: number, core: number) {
    this.texture = softDisc(core);
    this.material = new THREE.MeshBasicMaterial({ color: SHADE_COLOUR, map: this.texture, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    this.mesh = this.build(FIRST_CAPACITY);
  }
  begin(): void { this.used = 0; }
  add(matrix: THREE.Matrix4): void {
    if (this.used === this.mesh.instanceMatrix.count) this.grow();
    this.mesh.setMatrixAt(this.used, matrix);
    this.used += 1;
  }
  end(): void {
    this.mesh.count = this.used;
    this.mesh.visible = this.used > 0;
    this.mesh.instanceMatrix.needsUpdate = this.used > 0;
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.geometry.dispose(); this.material.dispose(); this.texture.dispose();
  }
  private build(capacity: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(this.geometry, this.material, capacity);
    mesh.name = this.name;
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.raycast = () => undefined;
    this.parent.add(mesh);
    return mesh;
  }
  private grow(): void {
    const old = this.mesh;
    this.mesh = this.build(old.instanceMatrix.count * 2);
    this.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
    old.removeFromParent();
    old.dispose();
  }
}

/**
 * Shadows of everything that moves: people, pets, horses and vehicles. The sun's shadow map is redrawn only a few
 * times a second, so its shadows stay metres behind somebody who runs, and the person seems to float. These follow
 * in every frame and cost two draw calls for the whole crowd.
 */
export class MovingShades {
  private readonly contact: DiscLayer;
  private readonly sun: DiscLayer;
  private readonly matrix = new THREE.Matrix4();
  constructor(parent: THREE.Object3D) {
    this.sun = new DiscLayer(parent, "Sun shade of moving things", SUN_OPACITY, SUN_CORE);
    this.contact = new DiscLayer(parent, "Shade under moving things", CONTACT_OPACITY, CONTACT_CORE);
  }
  /** Call once per frame before the first `add`. */
  begin(): void { this.sun.begin(); this.contact.begin(); }
  add(thing: Shaded): void {
    this.sun.add(sunMatrix(thing, this.matrix));
    this.contact.add(contactMatrix(thing, this.matrix));
  }
  /** Call once per frame after the last `add`. */
  end(): void { this.sun.end(); this.contact.end(); }
  dispose(): void { this.sun.dispose(); this.contact.dispose(); }
}

/** Lets a figure cast into the sun's shadow map or not. Call it before the map is drawn: parts load at any time. */
export function castIntoSunShadow(root: THREE.Object3D, casts: boolean): void {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.userData.castsSunShadow ??= node.castShadow;
    node.castShadow = casts && node.userData.castsSunShadow === true;
  });
}

const sizes = new WeakMap<THREE.Object3D, { parts: number; halfWidthM: number; halfLengthM: number; heightM: number }>();
/** Size of a vehicle as it stands, measured again only when its model has arrived. */
export function standingSize(root: THREE.Object3D): { halfWidthM: number; halfLengthM: number; heightM: number } {
  const known = sizes.get(root);
  if (known?.parts === root.children.length) return known;
  const turn = root.rotation.y;
  root.rotation.y = 0;
  root.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(root), size = box.isEmpty() ? new THREE.Vector3() : box.getSize(new THREE.Vector3());
  root.rotation.y = turn;
  root.updateWorldMatrix(false, true);
  const measured = { parts: root.children.length, halfWidthM: size.x / 2, halfLengthM: size.z / 2, heightM: size.y };
  sizes.set(root, measured);
  return measured;
}
