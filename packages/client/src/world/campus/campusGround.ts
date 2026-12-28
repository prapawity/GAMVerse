import * as THREE from "three";
import type { RoomLayout } from "@gammyverse/shared";
import { StaticSceneGroup } from "../staticSceneGroup";
import { MapGround3d } from "../surfaces/mapGround3d";
import { createHullRim } from "../hullRim";
import { createShipHull } from "../shipHull";
import { createShipCivicLots } from "../shipCivicLots";
import { CAMPUS_GRASS_COLOR, CAMPUS_STONE_COLOR } from "../zoneFloorColor";
import { makeCampusFloor } from "./campusRooms";
import { makeRoadSurfaceTexture } from "./roadSurface";
import { isTownLayout } from "../city/cityBackdrop";
import { createCityBackdrop } from "../city/cityBackdrop3d";

const ROAD_TEXTURE_MAX_ANISOTROPY = 8;

type CampusGroundOptions = {
  campusRoot: THREE.Group; roomLayout: RoomLayout | null;
  mapWorld: { width: number; depth: number }; activeFloor: { id: number; name: string; width: number; depth: number };
  registerBoundary(wall: THREE.Mesh): void; getMaxAnisotropy(): number;
  makeGround?(layout: RoomLayout): MapGround3d;
  makeRoadTexture?(roads: NonNullable<RoomLayout["roadways"]>, mapWidth: number, mapDepth: number): THREE.Texture;
};
/** Attach ground, legacy floors, hull and roads in their original scene order. The caller owns their lifetime. */
export function createCampusGround({ campusRoot, roomLayout, mapWorld, activeFloor, registerBoundary, getMaxAnisotropy,
  makeGround = layout => new MapGround3d(layout), makeRoadTexture = makeRoadSurfaceTexture }: CampusGroundOptions) {
  const campusFloorGroups = new Map<number, StaticSceneGroup>();
  // A painted map brings its own ground. Older layouts keep the ship: coloured floor, hull, lots and roads.
  const mapGround = roomLayout?.ground ? makeGround(roomLayout) : null;
  if (mapGround) campusRoot.add(mapGround.root);
  if (roomLayout && isTownLayout(roomLayout)) {
    const city = createCityBackdrop(roomLayout);
    city.position.set(mapWorld.width / 2, 0, mapWorld.depth / 2);
    campusRoot.add(city);
  }
  for (const floor of mapGround ? [] : [activeFloor]) {
    const floorGroup = new StaticSceneGroup();
    floorGroup.name = `Campus floor ${floor.id}`;
    floorGroup.userData.blasterSurface = "floor";
    floorGroup.visible = true;
    campusFloorGroups.set(floor.id, floorGroup);
    campusRoot.add(floorGroup);
    const campusFloor = makeCampusFloor(floor, roomLayout?.roadways?.length ? CAMPUS_GRASS_COLOR : CAMPUS_STONE_COLOR);
    floorGroup.add(campusFloor.group);
    campusFloor.boundaryWalls.forEach((wall) => registerBoundary(wall));
  }
  if (!mapGround) campusRoot.add(createHullRim(mapWorld), createShipHull(mapWorld));
  if (roomLayout && !mapGround) {
    const civicLots = createShipCivicLots(roomLayout, mapWorld);
    if (civicLots) campusRoot.add(civicLots);
  }
  const roadwayGroup = new THREE.Group();
  roadwayGroup.name = "Generated office roads";
  const roads = mapGround ? [] : roomLayout?.roadways ?? [];
  if (roads.length) {
    const texture = makeRoadTexture(roads, mapWorld.width, mapWorld.depth);
    texture.anisotropy = Math.min(ROAD_TEXTURE_MAX_ANISOTROPY, getMaxAnisotropy());
    const surface = new THREE.Mesh(
      new THREE.PlaneGeometry(mapWorld.width, mapWorld.depth),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    surface.rotation.x = -Math.PI / 2;
    surface.position.set(mapWorld.width / 2, 0.026, mapWorld.depth / 2);
    surface.name = "Unified 2D-painted roadway texture";
    surface.renderOrder = 1;
    surface.receiveShadow = false;
    surface.userData.blasterSurface = "floor";
    roadwayGroup.add(surface);
  }
  campusRoot.add(roadwayGroup);
  return { mapGround, campusFloorGroups };
}
