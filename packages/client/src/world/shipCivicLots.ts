import * as THREE from "three";
import { CIVIC_LOT_DEPTH_M, compactCivicLots, type RoomLayout } from "@gammyverse/shared";

// Ground art for the two open civic lots, sized from the saved layout (docs/SPACESHIP_THEME_PLAN.md, Phase B):
// the garden under the dome (beds, cross paths and a round water tank) and the sports deck (turf, lines, centre circle).
// Replaces the fixed-coordinate park and football field visuals that only fitted the old 52 m civic row.
const GROUND_Y_M = 0.01;
const LINE_Y_M = 0.02;
const EDGE_INSET_M = 1;
const PATH_WIDTH_M = 2;
const TANK_RADIUS_M = 3;
const LINE_WIDTH_M = 0.12;
const COLORS = {
  gardenBed: 0x5f9e58,
  gardenBedAlt: 0x6eae62,
  path: 0xc9cfd6,
  tank: 0x2b9ac8,
  tankRim: 0x8d97a3,
  turf: 0x3f8f6a,
  turfStripe: 0x479a73,
  line: 0xeaf6ff,
} as const;

const noRaycastFloor = (mesh: THREE.Mesh) => { mesh.receiveShadow = true; mesh.userData.blasterSurface = "floor"; return mesh; };

function flat(width: number, depth: number, color: number, x: number, z: number, y = GROUND_Y_M) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  return noRaycastFloor(mesh);
}

function garden(width: number, depth: number): THREE.Group {
  const group = new THREE.Group();
  const bedW = (width - 2 * EDGE_INSET_M - PATH_WIDTH_M) / 2;
  const bedD = (depth - 2 * EDGE_INSET_M - PATH_WIDTH_M) / 2;
  group.add(flat(width - 2 * EDGE_INSET_M, depth - 2 * EDGE_INSET_M, COLORS.path, 0, 0));
  for (const [index, [sx, sz]] of ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).entries()) {
    group.add(flat(bedW, bedD, index % 3 ? COLORS.gardenBed : COLORS.gardenBedAlt, sx * (PATH_WIDTH_M + bedW) / 2, sz * (PATH_WIDTH_M + bedD) / 2, LINE_Y_M));
  }
  const rim = new THREE.Mesh(new THREE.CircleGeometry(TANK_RADIUS_M + 0.4, 32), new THREE.MeshStandardMaterial({ color: COLORS.tankRim, roughness: 0.6, metalness: 0.3 }));
  const water = new THREE.Mesh(new THREE.CircleGeometry(TANK_RADIUS_M, 32), new THREE.MeshStandardMaterial({ color: COLORS.tank, roughness: 0.15 }));
  for (const [mesh, y] of [[rim, LINE_Y_M + 0.005], [water, LINE_Y_M + 0.01]] as const) {
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    group.add(noRaycastFloor(mesh));
  }
  return group;
}

function sportsDeck(width: number, depth: number): THREE.Group {
  const group = new THREE.Group();
  const pitchW = width - 2 * EDGE_INSET_M;
  const pitchD = depth - 2 * EDGE_INSET_M;
  group.add(flat(pitchW, pitchD, COLORS.turf, 0, 0));
  const stripes = Math.max(2, Math.round(pitchW / 4));
  for (let index = 0; index < stripes; index += 2) {
    group.add(flat(pitchW / stripes, pitchD, COLORS.turfStripe, -pitchW / 2 + (index + 0.5) * pitchW / stripes, 0, GROUND_Y_M + 0.004));
  }
  const line = (w: number, d: number, x: number, z: number) => group.add(flat(w, d, COLORS.line, x, z, LINE_Y_M));
  for (const side of [-1, 1]) {
    line(pitchW, LINE_WIDTH_M, 0, side * pitchD / 2);
    line(LINE_WIDTH_M, pitchD, side * pitchW / 2, 0);
  }
  line(LINE_WIDTH_M, pitchD, 0, 0);
  const circleRadius = Math.min(pitchD / 2 - 1, 4);
  const circle = new THREE.Mesh(new THREE.RingGeometry(circleRadius - LINE_WIDTH_M, circleRadius, 40), new THREE.MeshStandardMaterial({ color: COLORS.line }));
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = LINE_Y_M;
  group.add(noRaycastFloor(circle));
  return group;
}

/** Null for layouts without the compact civic row. */
export function createShipCivicLots(layout: RoomLayout, world: { width: number; depth: number }): THREE.Group | null {
  const lots = compactCivicLots(layout);
  if (!lots) return null;
  const group = new THREE.Group();
  group.name = "Garden and sports deck ground";
  const gardenGround = garden(lots.park.width, CIVIC_LOT_DEPTH_M);
  gardenGround.position.x = lots.park.x;
  const deck = sportsDeck(lots.field.width, CIVIC_LOT_DEPTH_M);
  deck.position.x = lots.field.x;
  group.add(gardenGround, deck);
  // Layout coordinates are centred; the 3D scene puts the map's north-west corner at the origin.
  group.position.set(world.width / 2, 0, world.depth / 2);
  return group;
}
