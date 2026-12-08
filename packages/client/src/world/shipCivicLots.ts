import { GARDEN_BASE_COLOR, gardenGroundCover, gardenIslands } from "./civicGardenDesign";
import * as THREE from "three";
import { AIRFIELD_PAD_RADIUS_M, CIVIC_LOT_DEPTH_M, CIVIC_TRACK_WIDTH_M, campusCivicDesign, type RoomLayout } from "@gammyverse/shared";

// Ground art for the garden and aircraft stands, sized from the saved civic row.
const GROUND_Y_M = 0.01;
const LINE_Y_M = 0.02;
const EDGE_INSET_M = 1;
const noRaycastFloor = (mesh: THREE.Mesh) => { mesh.receiveShadow = true; mesh.userData.blasterSurface = "floor"; return mesh; };

function flat(width: number, depth: number, color: number, x: number, z: number, y = GROUND_Y_M) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  return noRaycastFloor(mesh);
}

function garden(width: number, depth: number): THREE.Group {
  const group = new THREE.Group();
  group.add(flat(width - 2 * EDGE_INSET_M, depth - 2 * EDGE_INSET_M, new THREE.Color(GARDEN_BASE_COLOR).getHex(), 0, 0));
  for (const island of gardenIslands(width, depth)) {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshStandardMaterial({ color: island.color, roughness: 1 }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.set(island.rx, island.rz, 1);
    mesh.position.set(island.x, LINE_Y_M, island.z);
    group.add(noRaycastFloor(mesh));
  }
  const cover = gardenGroundCover(width, depth);
  for (const color of ["#668c61", "#91ae7c"]) {
    const items = cover.filter(item => item.color === color);
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.12), new THREE.MeshStandardMaterial({ color, roughness: 1 }), items.length);
    const transform = new THREE.Object3D();
    items.forEach((item, index) => {
      transform.position.set(item.x, LINE_Y_M + 0.003, item.z);
      transform.rotation.x = -Math.PI / 2;
      transform.scale.set(item.width, 1, 1);
      transform.updateMatrix();
      mesh.setMatrixAt(index, transform.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    group.add(noRaycastFloor(mesh));
  }
  return group;
}

function airfield(width: number, depth: number, pads: { x: number; z: number }[]): THREE.Group {
  const group = new THREE.Group();
  group.add(flat(width - 2 * EDGE_INSET_M, depth - 2 * EDGE_INSET_M, 0x354650, 0, 0));
  for (const { x, z } of pads) {
    const circle = new THREE.Mesh(new THREE.RingGeometry(AIRFIELD_PAD_RADIUS_M - 0.16, AIRFIELD_PAD_RADIUS_M, 40), new THREE.MeshStandardMaterial({ color: 0x79dce8 }));
    circle.rotation.x = -Math.PI / 2;
    circle.position.set(x, LINE_Y_M, z);
    group.add(noRaycastFloor(circle));
    for (const side of [-1, 1]) group.add(flat(0.18, 3, 0xeaf6ff, x + side * 0.85, z, LINE_Y_M));
    group.add(flat(1.85, 0.18, 0xeaf6ff, x, z, LINE_Y_M));
    for (const side of [-1, 1]) group.add(flat(1.1, 0.2, 0xf4c96b, x, z + side * (AIRFIELD_PAD_RADIUS_M + 0.75), LINE_Y_M));
  }
  return group;
}

function carPark(width: number, depth: number, spots: { x: number; z: number }[]): THREE.Group {
  const group = new THREE.Group();
  group.add(flat(width - 2, depth - 2, 0x53636a, 0, 0));
  for (const { x, z } of spots) {
    for (const side of [-1, 1]) group.add(flat(0.1, 3.4, 0xe5eadf, x + side * 1.65, z, LINE_Y_M));
    group.add(flat(3.3, 0.1, 0xe5eadf, x, z + Math.sign(z) * 1.7, LINE_Y_M));
  }
  return group;
}

function runningTrack(width: number, depth: number): THREE.Group {
  const group = new THREE.Group();
  for (const side of [-1, 1]) {
    group.add(flat(width, CIVIC_TRACK_WIDTH_M, 0xa9564d, 0, side * (depth - CIVIC_TRACK_WIDTH_M) / 2, 0.032));
    group.add(flat(CIVIC_TRACK_WIDTH_M, depth, 0xa9564d, side * (width - CIVIC_TRACK_WIDTH_M) / 2, 0, 0.032));
    group.add(flat(width - 0.5, 0.08, 0xf5e8d3, 0, side * (depth - CIVIC_TRACK_WIDTH_M) / 2, 0.038));
    group.add(flat(0.08, depth - 0.5, 0xf5e8d3, side * (width - CIVIC_TRACK_WIDTH_M) / 2, 0, 0.038));
  }
  return group;
}

function footballPitch(width: number, depth: number): THREE.Group {
  const group = new THREE.Group();
  const w = width - 2 * EDGE_INSET_M, d = depth - 2 * EDGE_INSET_M;
  group.add(flat(w, d, 0x528b60, 0, 0));
  const line = (a: number, b: number, x: number, z: number) => group.add(flat(a, b, 0xf3f6df, x, z, LINE_Y_M));
  for (const side of [-1, 1]) { line(w, 0.12, 0, side * d / 2); line(0.12, d, side * w / 2, 0); }
  line(0.12, d, 0, 0);
  const radius = Math.min(2.4, d / 4);
  const circle = new THREE.Mesh(new THREE.RingGeometry(radius - 0.12, radius, 32), new THREE.MeshStandardMaterial({ color: 0xf3f6df }));
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = LINE_Y_M;
  group.add(noRaycastFloor(circle));
  for (const side of [-1, 1]) {
    const material = new THREE.MeshStandardMaterial({ color: 0xf3f6df });
    for (const z of [-1.4, 1.4]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 0.1), material);
      post.raycast = () => {};
      post.position.set(side * (w / 2 - 0.2), 0.7, z);
      group.add(post);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.9), material);
    bar.raycast = () => {};
    bar.position.set(side * (w / 2 - 0.2), 1.4, 0);
    group.add(bar);
  }
  return group;
}

/** Null for layouts without the compact civic row. */
export function createShipCivicLots(layout: RoomLayout, world: { width: number; depth: number }): THREE.Group | null {
  const lots = campusCivicDesign(layout);
  if (!lots) return null;
  const group = new THREE.Group();
  group.name = "Garden and aircraft landing ground";
  const gardenGround = garden(lots.garden.width, CIVIC_LOT_DEPTH_M);
  gardenGround.position.x = lots.garden.x;
  const deck = airfield(lots.airfield.width, CIVIC_LOT_DEPTH_M, lots.pads.map(pad => ({ x: pad.x - lots.airfield.x, z: pad.z })));
  deck.position.x = lots.airfield.x;
  const pitch = footballPitch(lots.football.width, CIVIC_LOT_DEPTH_M);
  pitch.position.x = lots.football.x;
  const parking = carPark(lots.parking.width, CIVIC_LOT_DEPTH_M, lots.parkingSpots.map(spot => ({ x: spot.x - lots.parking.x, z: spot.z })));
  parking.position.x = lots.parking.x;
  const track = runningTrack(lots.track.width, lots.track.depth);
  track.position.x = lots.track.x;
  group.add(gardenGround, deck, pitch, parking, track);
  // Layout coordinates are centred; the 3D scene puts the map's north-west corner at the origin.
  group.position.set(world.width / 2, 0, world.depth / 2);
  return group;
}
