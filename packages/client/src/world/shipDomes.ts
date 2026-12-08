import * as THREE from "three";
import { CIVIC_LOT_DEPTH_M, compactCivicLots, type RoomLayout } from "@gammyverse/shared";
import { SHIP_PALETTE } from "./shipPalette";

// Garden dome over the park lot.
// Purely visual: no collision, and the meshes ignore raycasts so clicks and auto-move reach the ground below.
const DOME_HEIGHT_M = 9;
const DOME_OPACITY = 0.1;
const DOME_RIB_COUNT = 10;
const noRaycast = () => undefined;

function glassDome(width: number, depth: number): THREE.Group {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: SHIP_PALETTE.domeGlass, transparent: true, opacity: DOME_OPACITY, roughness: 0.05, metalness: 0, depthWrite: false, side: THREE.DoubleSide }),
  );
  shell.scale.set(width / 2, DOME_HEIGHT_M, depth / 2);
  shell.renderOrder = 2;
  const ribs = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.SphereGeometry(1, DOME_RIB_COUNT, 4, 0, Math.PI * 2, 0, Math.PI / 2), 1),
    new THREE.LineBasicMaterial({ color: SHIP_PALETTE.domeFrame, transparent: true, opacity: 0.55 }),
  );
  ribs.scale.copy(shell.scale);
  for (const mesh of [shell, ribs]) mesh.raycast = noRaycast;
  group.add(shell, ribs);
  return group;
}

/** Null for layouts without the compact civic row (they have no compact civic lots). */
export function createShipDomes(layout: RoomLayout, world: { width: number; depth: number }): THREE.Group | null {
  const lots = compactCivicLots(layout);
  if (!lots) return null;
  const group = new THREE.Group();
  group.name = "Garden dome";
  const dome = glassDome(lots.park.width, CIVIC_LOT_DEPTH_M);
  dome.position.x = lots.park.x;
  group.add(dome);
  // Layout coordinates are centred; the 3D scene puts the map's north-west corner at the origin.
  group.position.set(world.width / 2, 0, world.depth / 2);
  return group;
}
