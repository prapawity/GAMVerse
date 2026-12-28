import * as THREE from "three";
import type { GroundHeight, RoomLayout } from "@gammyverse/shared";
import type { DomeEntry, DomeShape } from "./proximityGroupShape";
import { createDomeMaterial } from "./proximityDomeMaterial";
import { proximityDomeRooms, type DomeRoom } from "./proximityDomeRooms";
import { PROXIMITY_DOME } from "./proximityDomeStyle";

const GROUND_LIFT_M = .03;
const NO_ROOMS: readonly DomeRoom[] = [];
const NO_OFFSET = { x: 0, z: 0 };
export interface ProximityDome {
  group: THREE.Group;
  update(visible: boolean, shape: DomeShape | null, own?: boolean, rooms?: readonly DomeRoom[], offset?: { x: number; z: number }): void;
  dispose(): void;
}

/** One continuous hemisphere; terrain and people remain visible through its 20% surface. */
export function createProximityDome(heightAt?: GroundHeight): ProximityDome {
  const group = new THREE.Group(), surface = createDomeMaterial();
  const geometry = new THREE.SphereGeometry(1, PROXIMITY_DOME.widthSegments, PROXIMITY_DOME.heightSegments, 0, Math.PI * 2, 0, Math.PI / 2);
  const cap = new THREE.Mesh(geometry, surface.material);
  cap.renderOrder = 5;
  cap.raycast = () => undefined;
  group.add(cap);
  group.visible = false;
  return {
    group,
    update(visible, shape, own = true, rooms = NO_ROOMS, offset = NO_OFFSET) {
      group.visible = visible && shape !== null;
      if (!group.visible || !shape) return;
      group.position.set(shape.x, GROUND_LIFT_M + (heightAt?.(shape.x, shape.z) ?? 0), shape.z);
      group.scale.set(shape.radius, shape.radius * PROXIMITY_DOME.heightRatio, shape.radius);
      surface.update(own, shape, rooms, offset);
    },
    dispose() { geometry.dispose(); surface.dispose(); group.removeFromParent(); },
  };
}
export interface ProximityDomeSet {
  update(entries: readonly DomeEntry[], offset: { x: number; z: number }, layout?: RoomLayout | null): void;
  dispose(): void;
}
export function createProximityDomeSet(parent: THREE.Object3D, heightAt?: GroundHeight): ProximityDomeSet {
  const domes = new Map<string, ProximityDome>();
  return {
    update(entries, offset, layout) {
      const rooms = proximityDomeRooms(layout), live = new Set(entries.map(entry => entry.key));
      for (const [key, dome] of domes) if (!live.has(key)) { dome.dispose(); domes.delete(key); }
      for (const entry of entries) {
        let dome = domes.get(entry.key);
        if (!dome) { dome = createProximityDome(heightAt); parent.add(dome.group); domes.set(entry.key, dome); }
        dome.update(true, { ...entry.shape, x: entry.shape.x + offset.x, z: entry.shape.z + offset.z }, entry.own, rooms, offset);
      }
    },
    dispose() { for (const dome of domes.values()) dome.dispose(); domes.clear(); },
  };
}
