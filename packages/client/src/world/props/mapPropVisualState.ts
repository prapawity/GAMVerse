import type * as THREE from "three";
import type { RoomLayout, RoomLayoutProp } from "@gammyverse/shared";
import type { BoxModelInstances } from "./boxModelInstances";
import type { CameraOcclusion } from "../camera/cameraOcclusion";
import type { OfficeMapSceneLayers } from "../officeMapSceneLayers";
import type { RoadsideSceneryVisibility } from "../roadsideScenery";
import type { ProgressiveSceneJobs } from "./progressiveSceneJobs";

export type PropHandle = { removed: boolean; objects: THREE.Object3D[]; cullable: THREE.Object3D[]; onRemove: Array<() => void> };
export type DeferredPropLoad = { propId: string; position: THREE.Vector3; started: boolean; start(): void };
/** These collections are shared by setup, incremental updates, the render loop and teardown. */
export function createMapPropVisualState() {
  return {
    distanceCulledPropVisuals: [] as THREE.Object3D[], deferredPropModelLoads: [] as DeferredPropLoad[], furniturePieces: [] as THREE.Object3D[],
    movableVehicleEditHandles: new Map<string, THREE.Object3D[]>(), mapPropSelectionHighlights: new Map<string, THREE.Group>(), renderedPropScales: new Map<string, number>(),
  };
}
export type MapPropVisualState = ReturnType<typeof createMapPropVisualState>;
export type LegacyPropLoader = (name: string, loaded: (object: THREE.Group) => void, failed: (error: unknown) => void) => void;
export type PropModels = {
  boxModelFor(asset: string): string | undefined;
  loadBoxModelGeometry(id: string): Promise<unknown>;
  loadProp(prop: RoomLayoutProp, loaded: (object: THREE.Group) => void, failed: (error: unknown) => void): void;
  loadObjModel: LegacyPropLoader;
};
/** Only the map objects' scene owners and live lifetime/visibility queries cross this boundary. */
export type MapPropVisualContext = {
  world: {
    roomLayout: RoomLayout; mapWorld: { width: number; depth: number };
    standsAt(prop: RoomLayoutProp): number; isDisposed(): boolean; isVisible(prop: RoomLayoutProp): boolean;
    progressive?: Pick<ProgressiveSceneJobs, "enqueue" | "cancel">;
    initialFocus?: { x: number; z: number };
  };
  scene: {
    campusMapProps: THREE.Object3D; mapSceneLayers: OfficeMapSceneLayers;
    cameraOcclusion: Pick<CameraOcclusion, "register" | "unregister">; boxModelInstances: Pick<BoxModelInstances, "add">;
    roadsideScenery: RoadsideSceneryVisibility;
  };
  state: MapPropVisualState;
  assets: {
    models: PropModels; disposeObjectResources(root: THREE.Object3D): void; disposeGraphicsTree(root: THREE.Object3D): void;
  };
};
