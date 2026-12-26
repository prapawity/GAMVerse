import * as THREE from "three";
import { roomBoundaryWalls, type CampusRoom } from "@gammyverse/shared";
import { CAMPUS_BOUNDARY_WALL_HEIGHT_M } from "../camera/constants";
import { CAMPUS_STONE_COLOR } from "../zoneFloorColor";
import { makeSign } from "../signTexture";
import { abbreviateRoomName } from "../roomLabel";
export const ROOM_SIGN_HEIGHT_M = 0.62;

export type CampusFloorId = 0;
export function makeCampusRoom(room: CampusRoom, floor: CampusFloorId, sign = makeSign) {
  const palette: Record<CampusRoom["kind"], number> = {
    "private-office": 0xdde8dc,
    "daily-meeting": 0xc9dfd1,
    townhall: 0xd8d8ed,
    cafeteria: 0xf0dfc9,
    restroom: 0xc9e4e7,
    gym: 0xd5e6d4,
    lobby: 0xe7ebdf,
    corridor: 0xd8dfd9,
  };
  const group = new THREE.Group();
  group.position.set(room.x, 0, room.z);
  // A continuous campus slab is built by makeCampusFloor below. These subtle
  // room inlays make each private suite readable without turning it into a
  // floating box with four closed walls.
  const floorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.4, room.width - 0.24), 0.035, Math.max(0.4, room.depth - 0.24)),
    new THREE.MeshStandardMaterial({ color: palette[room.kind], roughness: 0.9 }),
  );
  floorMesh.position.y = 0.008;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);
  const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xe7e9e3, roughness: 0.9 });
  const wallHeight = room.kind === "townhall" ? 2.2 : room.kind === "private-office" ? 1.55 : 1.7;
  const wallThickness = 0.18;
  const makeWall = (w: number, d: number, x: number, z: number) => ({ w, d, x, z });
  const halfW = room.width / 2;
  const halfD = room.depth / 2;
  const doorWidth = Math.min(1.6, room.width * 0.3);
  const frontSegment = Math.max(0, (room.width - doorWidth) / 2);
  // Every room connects to the shared hall through a visible doorway.
  const walls = [
    makeWall(room.width, wallThickness, 0, -halfD),
    makeWall(wallThickness, room.depth, -halfW, 0),
    makeWall(wallThickness, room.depth, halfW, 0),
    ...(frontSegment > 0.15
      ? [
          makeWall(frontSegment, wallThickness, -(doorWidth + frontSegment) / 2, halfD),
          makeWall(frontSegment, wallThickness, (doorWidth + frontSegment) / 2, halfD),
        ]
      : []),
  ];
  for (const wall of walls) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(wall.w, wallHeight, wall.d), wallMaterial);
    mesh.position.set(wall.x, wallHeight / 2, wall.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const markerGeometry = new THREE.BoxGeometry(0.36, 0.08, 0.36);
  const markerMaterial = new THREE.MeshStandardMaterial({ color: room.kind === "private-office" ? 0x638b72 : 0x527963, roughness: 0.7 });
  const furnitureFallback = new THREE.Group();
  furnitureFallback.name = "campus-furniture-fallback";
  if (room.kind === "private-office") {
    // A small desk/chair footprint stands in for the detailed OBJ assets in the overview.
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.55), markerMaterial);
    desk.position.set(0, 0.46, -0.55);
    desk.castShadow = true;
    furnitureFallback.add(desk);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.42), new THREE.MeshStandardMaterial({ color: 0x9d795e, roughness: 0.8 }));
    seat.position.set(0, 0.28, 0.35);
    furnitureFallback.add(seat);
  } else if (room.kind === "daily-meeting") {
    const table = new THREE.Mesh(new THREE.BoxGeometry(Math.min(room.width * 0.62, 6), 0.16, 1.8), markerMaterial);
    table.position.y = 0.52;
    table.castShadow = true;
    furnitureFallback.add(table);
    for (let i = 0; i < 7; i += 1) {
      const chair = new THREE.Mesh(markerGeometry, new THREE.MeshStandardMaterial({ color: 0x9d795e }));
      chair.position.set(-3.2 + i * 1.07, 0.22, -1.45);
      furnitureFallback.add(chair);
    }
    for (let i = 0; i < 6; i += 1) {
        const chair = new THREE.Mesh(markerGeometry, new THREE.MeshStandardMaterial({ color: 0x9d795e }));
        chair.position.set(-2.675 + i * 1.07, 0.22, 1.45);
        furnitureFallback.add(chair);
    }
    for (const side of [-1, 1]) {
      const chair = new THREE.Mesh(markerGeometry, new THREE.MeshStandardMaterial({ color: 0x9d795e }));
      chair.position.set(side * 3.4, 0.22, 0);
      furnitureFallback.add(chair);
    }
  } else if (room.kind === "townhall") {
    const stage = new THREE.Mesh(new THREE.BoxGeometry(room.width * 0.58, 0.42, 2.4), new THREE.MeshStandardMaterial({ color: 0x5c7968, roughness: 0.82 }));
    stage.position.set(0, 0.25, -room.depth * 0.32);
    stage.castShadow = true;
    furnitureFallback.add(stage);
    for (let row = 0; row < 10; row += 1) {
      for (let col = 0; col < 15; col += 1) {
        const seat = new THREE.Mesh(markerGeometry, new THREE.MeshStandardMaterial({ color: 0x877e9a }));
        seat.scale.set(0.7, 1, 0.7);
        seat.position.set(-7.7 + col * 1.1, 0.14, -3 + row * 1.12);
        furnitureFallback.add(seat);
      }
    }
  } else if (room.kind === "cafeteria") {
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        const table = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.12, 0.8), markerMaterial);
        table.position.set(-6 + col * 2.9, 0.5, -4.2 + row * 2.7);
        furnitureFallback.add(table);
        for (const side of [-1, 1]) {
          const chair = new THREE.Mesh(markerGeometry, new THREE.MeshStandardMaterial({ color: 0x9d795e }));
          chair.position.set(-6 + col * 2.9 + side * 0.9, 0.2, -4.2 + row * 2.7);
          furnitureFallback.add(chair);
        }
      }
    }
  } else if (room.kind === "restroom") {
    for (let stall = 0; stall < 4; stall += 1) {
      const cubicle = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.4, 1.55), new THREE.MeshStandardMaterial({ color: 0xf6f8f5, roughness: 0.9 }));
      cubicle.position.set(-2.4 + stall * 1.6, 0.7, 0.1);
      furnitureFallback.add(cubicle);
      const toilet = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }));
      toilet.position.set(-2.4 + stall * 1.6, 0.16, 0.25);
      furnitureFallback.add(toilet);
    }
  } else if (room.kind === "gym") {
    for (let i = 0; i < 3; i += 1) {
      const mat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.09, 1.2), new THREE.MeshStandardMaterial({ color: 0x6c9d84, roughness: 0.95 }));
      mat.position.set(-4.2 + i * 4.2, 0.08, 2.3);
      furnitureFallback.add(mat);
    }
    for (let i = 0; i < 3; i += 1) {
      const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.25, 12), new THREE.MeshStandardMaterial({ color: 0x52615a, metalness: 0.2, roughness: 0.6 }));
      weight.rotation.z = Math.PI / 2;
      weight.position.set(-3.8 + i * 3.8, 0.7, -2.2);
      furnitureFallback.add(weight);
    }
  }

  group.add(furnitureFallback);
  const label = sign(abbreviateRoomName(room.name), ROOM_SIGN_HEIGHT_M);
  label.userData.campusRoomNameLabel = true;
  label.position.set(0, wallHeight + 0.35, 0);
  group.add(label);
  group.userData.floor = floor;
  return group;
}

export function makeCampusFloor(floor: { id: number; name: string; width: number; depth: number }, outdoorGroundColor = CAMPUS_STONE_COLOR) {
  const group = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(floor.width, 0.22, floor.depth),
    new THREE.MeshStandardMaterial({ color: outdoorGroundColor, roughness: 0.92 }),
  );
  base.position.set(floor.width / 2, -0.12, floor.depth / 2);
  base.receiveShadow = true;
  group.add(base);

  const edge = new THREE.MeshStandardMaterial({ color: 0xd7d8d0, roughness: 0.86 });
  const boundaryWalls: THREE.Mesh[] = [];
  for (const footprint of roomBoundaryWalls(floor.width, floor.depth)) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(footprint.width, CAMPUS_BOUNDARY_WALL_HEIGHT_M, footprint.depth), edge);
    wall.position.set(footprint.x + floor.width / 2, CAMPUS_BOUNDARY_WALL_HEIGHT_M / 2, footprint.z + floor.depth / 2);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
    boundaryWalls.push(wall);
  }
  return { group, boundaryWalls };
}
