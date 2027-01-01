import * as THREE from "three";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { CAMPUS_LAYOUT, campusPropPlacements, type CampusRoom } from "@gammyverse/shared";
import type { StaticSceneGroup } from "../staticSceneGroup";
import { normalizePropModel } from "../props/propModelFit";
import { makeCampusRoom, type CampusFloorId } from "./campusRooms";

// Keep imported props at the same normalized scale as the playable office scene.
const CAMPUS_FURNITURE_SCALE = 1;
type FurnishingOptions = {
  campusFloorGroups: Map<number, StaticSceneGroup>; campusRoomNameLabels: THREE.Sprite[];
  mapWorld: { width: number; depth: number }; isDisposed(): boolean;
  loadModel(name: string, loaded: (model: THREE.Group) => void, failed: (cause: unknown) => void): void;
  disposeObject(object: THREE.Object3D): void;
  rooms?: readonly CampusRoom[]; makeRoom?: typeof makeCampusRoom;
};
/** Room roots belong to the floors; unmounted templates and late models retain their original explicit cleanup. */
export function createCampusFurnishings({ campusFloorGroups, campusRoomNameLabels, mapWorld, isDisposed, loadModel, disposeObject,
  rooms = CAMPUS_LAYOUT.rooms, makeRoom = makeCampusRoom }: FurnishingOptions) {
  const campusRoomViews = new Map<string, THREE.Group>();
  // Painted offices supply their own props and have no legacy floor to attach models to.
  if (!campusFloorGroups.size) return { ready: Promise.resolve(), disposeTemplates: () => {} };
  for (const room of rooms) {
    const floorGroup = campusFloorGroups.get(room.floor);
    if (floorGroup) {
      const view = makeRoom(room, room.floor as CampusFloorId);
      view.traverse((object) => {
        if (object instanceof THREE.Sprite && object.userData.campusRoomNameLabel) {
          object.userData.roomLabelX = room.x + mapWorld.width / 2;
          object.userData.roomLabelZ = room.z + mapWorld.depth / 2;
          campusRoomNameLabels.push(object);
        }
      });
      floorGroup.add(view);
      campusRoomViews.set(room.id, view);
    }
  }
  const campusPropHeights: Record<string, number> = { desk: 1.05, chairDesk: 0.9, computerScreen: 0.55, table: 1.05, chair: 0.8, toilet: 0.62, bathroomSink: 0.88 };
  const campusPropTemplates = new Map<string, THREE.Group>();
  const campusPropPromises = Object.entries(campusPropHeights).map(([name, height]) => new Promise<[string, THREE.Group | null]>((resolve) => {
    loadModel(name, (object) => {
      if (isDisposed()) { disposeObject(object); resolve([name, null]); return; }
      normalizePropModel(object, height);
      resolve([name, object]);
    }, () => resolve([name, null]));
  }));
  const ready = Promise.all(campusPropPromises).then((entries) => {
    const templates = new Map(entries.filter((entry): entry is [string, THREE.Group] => entry[1] !== null));
    if (isDisposed()) { templates.forEach(disposeObject); return; }
    templates.forEach((template, name) => campusPropTemplates.set(name, template));
    const measuredPropFootprints = new Map<string, { width: number; depth: number }>();
    for (const [name, template] of templates) {
      const bounds = new THREE.Box3().setFromObject(template);
      const size = bounds.getSize(new THREE.Vector3());
      measuredPropFootprints.set(name, { width: size.x, depth: size.z });
    }
    for (const room of rooms) {
      const placements = campusPropPlacements(room);
      if (!placements.length || !placements.every((placement) => templates.has(placement.asset))) continue;
      const view = campusRoomViews.get(room.id);
      const fallback = view?.getObjectByName("campus-furniture-fallback");
      if (!view || !fallback) continue;
      const props = new THREE.Group();
      props.name = "Kenney room furnishings";
      for (const placement of placements) {
        const template = templates.get(placement.asset)!;
        const footprint = measuredPropFootprints.get(placement.asset)!;
        const prop = SkeletonUtils.clone(template);
        prop.scale.multiplyScalar(CAMPUS_FURNITURE_SCALE);
        prop.position.set(placement.x, placement.y * CAMPUS_FURNITURE_SCALE, placement.z);
        prop.userData.collision = placement.collision;
        prop.userData.collisionFootprint = {
          width: footprint.width * CAMPUS_FURNITURE_SCALE,
          depth: footprint.depth * CAMPUS_FURNITURE_SCALE,
        };
        prop.traverse((object) => {
          if (object instanceof THREE.Mesh) { object.castShadow = true; object.receiveShadow = true; }
        });
        props.add(prop);
      }
      fallback.visible = false;
      view.add(props);
      campusFloorGroups.get(room.floor)?.invalidate();
    }
  });
  return { ready, disposeTemplates: () => campusPropTemplates.forEach(disposeObject) };
}
