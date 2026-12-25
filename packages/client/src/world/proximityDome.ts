import * as THREE from "three";
import type { GroundHeight } from "@gammyverse/shared";
import type { DomeEntry, DomeShape } from "./proximityGroupShape";

/** A ring of short dashes on the floor shows how far voices carry. It never tints the map: people and things keep their colours. */
export const VOICE_RING = { colour: 0xfff3d1, ownOpacity: 0.85, otherOpacity: 0.4, widthM: 0.09, dashM: 0.5, gapM: 0.35 } as const;
const GROUND_LIFT_M = 0.03;
const MIN_DASHES = 12;

/** How many dashes go around a ring of this size, and which share of each step is painted. */
export function voiceRingDashes(radiusM: number): { count: number; share: number } {
  const step = VOICE_RING.dashM + VOICE_RING.gapM;
  return { count: Math.max(MIN_DASHES, Math.round((Math.PI * 2 * radiusM) / step)), share: VOICE_RING.dashM / step };
}

export interface ProximityDome {
  group: THREE.Group;
  update(visible: boolean, shape: DomeShape | null, own?: boolean): void;
  dispose(): void;
}

function ringGeometry(radiusM: number): THREE.BufferGeometry {
  const { count, share } = voiceRingDashes(radiusM), inner = 1 - VOICE_RING.widthM / radiusM, places: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const from = (i / count) * Math.PI * 2, to = ((i + share) / count) * Math.PI * 2;
    const [a, b, c, d] = [[inner, from], [1, from], [1, to], [inner, to]].map(([r, angle]) => [Math.cos(angle!) * r!, 0, Math.sin(angle!) * r!]) as [number[], number[], number[], number[]];
    places.push(...a, ...c, ...b, ...a, ...d, ...c);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(places, 3));
  return geometry;
}

const VERTICES_PER_DASH = 6;
/** Lifts each dash to the ground under it. */
function layOnGround(geometry: THREE.BufferGeometry, { x, z, radius }: DomeShape, heightAt: GroundHeight): void {
  const place = geometry.getAttribute("position") as THREE.BufferAttribute;
  let moved = false;
  for (let first = 0; first < place.count; first += VERTICES_PER_DASH) {
    const y = heightAt(x + place.getX(first) * radius, z + place.getZ(first) * radius);
    if (Math.abs(place.getY(first) - y) < 1e-4) continue;
    for (let i = 0; i < VERTICES_PER_DASH; i += 1) place.setY(first + i, y);
    moved = true;
  }
  if (moved) place.needsUpdate = true;
}

/** The ring of one group, sized each frame to the group's shared shape. */
export function createProximityDome(heightAt?: GroundHeight): ProximityDome {
  const group = new THREE.Group(), material = new THREE.MeshBasicMaterial({ color: VOICE_RING.colour, transparent: true, depthWrite: false });
  group.visible = false;
  const ring = new THREE.Mesh(new THREE.BufferGeometry(), material);
  ring.renderOrder = 5;
  ring.raycast = () => undefined;
  group.add(ring);
  let dashes = 0;
  return {
    group,
    update(visible, shape, own = true) {
      group.visible = visible && shape !== null;
      if (!group.visible || !shape) return;
      material.opacity = own ? VOICE_RING.ownOpacity : VOICE_RING.otherOpacity;
      group.position.set(shape.x, GROUND_LIFT_M, shape.z);
      group.scale.set(shape.radius, 1, shape.radius);
      const { count } = voiceRingDashes(shape.radius);
      if (count !== dashes) {
        dashes = count;
        ring.geometry.dispose();
        ring.geometry = ringGeometry(shape.radius);
      }
      if (heightAt) layOnGround(ring.geometry, shape, heightAt);
    },
    dispose() { ring.geometry.dispose(); material.dispose(); group.removeFromParent(); },
  };
}

export interface ProximityDomeSet {
  update(entries: readonly DomeEntry[], offset: { x: number; z: number }): void;
  dispose(): void;
}

/** One dome per visible proximity group, created and released as groups form and dissolve. */
export function createProximityDomeSet(parent: THREE.Object3D, heightAt?: GroundHeight): ProximityDomeSet {
  const domes = new Map<string, ProximityDome>();
  return {
    update(entries, offset) {
      const live = new Set(entries.map(entry => entry.key));
      for (const [key, dome] of domes) if (!live.has(key)) { dome.dispose(); domes.delete(key); }
      for (const entry of entries) {
        let dome = domes.get(entry.key);
        if (!dome) { dome = createProximityDome(heightAt); parent.add(dome.group); domes.set(entry.key, dome); }
        dome.update(true, { ...entry.shape, x: entry.shape.x + offset.x, z: entry.shape.z + offset.z }, entry.own);
      }
    },
    dispose() { for (const dome of domes.values()) dome.dispose(); domes.clear(); },
  };
}
