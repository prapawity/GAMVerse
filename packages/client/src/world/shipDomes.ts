import * as THREE from "three";
import { CIVIC_LOT_DEPTH_M, compactCivicLots, type RoomLayout } from "@gammyverse/shared";
import { SHIP_PALETTE } from "./shipPalette";

// Garden dome over the park lot and a light frame around the sports deck (docs/SPACESHIP_THEME_PLAN.md, Phase B).
// Purely visual: no collision, and the meshes ignore raycasts so clicks and auto-move reach the ground below.
const DOME_HEIGHT_M = 9;
const DOME_OPACITY = 0.1;
const DOME_RIB_COUNT = 10;
const FRAME_HEIGHT_M = 3.2;
const FRAME_POST_SIZE_M = 0.25;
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

function lightFrame(width: number, depth: number): THREE.Group {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: SHIP_PALETTE.domeFrame });
  const bar = (w: number, d: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, FRAME_POST_SIZE_M, d), material);
    mesh.position.set(x, y, z);
    mesh.raycast = noRaycast;
    group.add(mesh);
  };
  for (const side of [-1, 1]) {
    bar(width, FRAME_POST_SIZE_M, 0, FRAME_HEIGHT_M, side * depth / 2);
    bar(FRAME_POST_SIZE_M, depth, side * width / 2, FRAME_HEIGHT_M, 0);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(FRAME_POST_SIZE_M, FRAME_HEIGHT_M, FRAME_POST_SIZE_M), material);
    post.position.set(sx * width / 2, FRAME_HEIGHT_M / 2, sz * depth / 2);
    post.raycast = noRaycast;
    group.add(post);
  }
  return group;
}

/** Null for layouts without the compact civic row (they have no park or field lot). */
export function createShipDomes(layout: RoomLayout, world: { width: number; depth: number }): THREE.Group | null {
  const lots = compactCivicLots(layout);
  if (!lots) return null;
  const group = new THREE.Group();
  group.name = "Garden dome and sports deck";
  const dome = glassDome(lots.park.width, CIVIC_LOT_DEPTH_M);
  dome.position.x = lots.park.x;
  const frame = lightFrame(lots.field.width, CIVIC_LOT_DEPTH_M);
  frame.position.x = lots.field.x;
  group.add(dome, frame);
  // Layout coordinates are centred; the 3D scene puts the map's north-west corner at the origin.
  group.position.set(world.width / 2, 0, world.depth / 2);
  return group;
}
