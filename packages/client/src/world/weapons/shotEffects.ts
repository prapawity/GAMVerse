import * as THREE from "three";
import { createWeaponAttackTrace, updateWeaponAttackTrace } from "./weaponAttackTrace";

const SPLAT_COLOURS = [0xfb8500, 0x219ebc, 0xffb703, 0x8ecae6], OUTER_BEAM = 0xfb8500;
const BEAM_MS = 500, SPLAT_MS = 700, SURFACE_GAP_M = 0.012;
type Effect = { beam: THREE.Group; splat: THREE.Group | null; createdAtMs: number };

/** Tracers and splashes of colour of the toys, of the own one and of everybody else's. */
export class ShotEffects {
  private readonly effects: Effect[] = [];
  constructor(private readonly scene: THREE.Scene, private readonly throwAway: (root: THREE.Object3D) => void) {}

  shot(start: THREE.Vector3, end: THREE.Vector3, kind: string, nowMs: number, splat: THREE.Group | null = null): void {
    const beam = createWeaponAttackTrace(start, end, kind);
    this.scene.add(beam);
    if (splat) this.scene.add(splat);
    this.effects.push({ beam, splat, createdAtMs: nowMs });
  }

  update(nowMs: number): void {
    for (let i = this.effects.length - 1; i >= 0; i -= 1) {
      const { beam, splat, createdAtMs } = this.effects[i]!, elapsed = nowMs - createdAtMs;
      fadeBeam(beam, Math.max(0, 1 - elapsed / BEAM_MS));
      updateWeaponAttackTrace(beam, elapsed);
      if (splat) {
        const progress = Math.min(1, elapsed / SPLAT_MS);
        splat.scale.setScalar(0.72 + progress * 0.9);
        ((splat.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - progress);
      }
      if (elapsed >= (splat ? SPLAT_MS : BEAM_MS)) { this.remove(this.effects[i]!); this.effects.splice(i, 1); }
    }
  }

  dispose(): void { this.effects.forEach((effect) => this.remove(effect)); this.effects.length = 0; }

  private remove({ beam, splat }: Effect): void {
    for (const root of [beam, splat]) if (root) { this.scene.remove(root); this.throwAway(root); }
  }
}

function fadeBeam(beam: THREE.Group, share: number): void {
  beam.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const material = object.material as THREE.MeshBasicMaterial;
    material.opacity = (material.color.getHex() === OUTER_BEAM ? 0.72 : 1) * share;
  });
}

/** A splash of colour where the toy hit something. */
export function createSplat(hit: THREE.Intersection, at: THREE.Vector3, camera: THREE.Camera): THREE.Group {
  const splat = new THREE.Group(), colour = SPLAT_COLOURS[Math.floor(Math.random() * SPLAT_COLOURS.length)];
  if (hit.face) {
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    splat.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    splat.position.copy(at).addScaledVector(normal, SURFACE_GAP_M);
  } else {
    splat.quaternion.copy(camera.quaternion);
    splat.position.copy(at);
  }
  const paint = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.9, depthWrite: false });
  splat.add(new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), paint));
  for (let i = 0; i < 7; i += 1) {
    const angle = (Math.PI * 2 * i) / 7, dot = new THREE.Mesh(new THREE.CircleGeometry(0.045 + Math.random() * 0.025, 7), paint);
    dot.position.set(Math.cos(angle) * (0.12 + Math.random() * 0.08), Math.sin(angle) * (0.12 + Math.random() * 0.08), 0.006);
    splat.add(dot);
  }
  const spark = new THREE.MeshBasicMaterial({ color: 0xfff2ad, transparent: true, opacity: 0.95, depthWrite: false });
  for (let i = 0; i < 4; i += 1) {
    const angle = (Math.PI * 2 * (i + 0.5)) / 4, piece = new THREE.Mesh(new THREE.TetrahedronGeometry(0.055, 0), spark);
    piece.position.set(Math.cos(angle) * 0.28, Math.sin(angle) * 0.28, 0.01);
    splat.add(piece);
  }
  return splat;
}
