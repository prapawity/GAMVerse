import * as THREE from "three";
import { ROOM_PROP_CATALOG, type RoomLayout, type RoomLayoutProp, type RoomPropDefinition } from "@gammyverse/shared";
import { OfficeMapSceneLayers } from "../officeMapSceneLayers";
import { RoadsideSceneryVisibility } from "../roadsideScenery";
import { mountLiveMapProps, type PropVisualSync } from "./liveMapProps";
import { createMapPropVisualState, type MapPropVisualContext } from "./mapPropVisualState";
import { isInstancedScenery } from "../instancedScenery";

export const seatDefinition = ROOM_PROP_CATALOG.find(item => item.interaction === "sit")!;
export const surfaceDefinition = ROOM_PROP_CATALOG.find(item => item.supportsPlacement)!;
export const treeDefinition = ROOM_PROP_CATALOG.find(item => isInstancedScenery(item) && !item.vehicleId)!;
export const vehicleDefinition = ROOM_PROP_CATALOG.find(item => item.vehicleId)!;
export const prop = (id: string, definition: RoomPropDefinition = seatDefinition, rest: Partial<RoomLayoutProp> = {}): RoomLayoutProp => ({
  id, asset: definition.asset, width: definition.width, depth: definition.depth, collision: definition.collision, x: 0, z: 0, rotation: 0, ...rest,
});
export const map = (props: RoomLayoutProp[] = []): RoomLayout => ({ version: 1, props, zones: [], walls: [], doors: [], dimensions: { width: 60, depth: 60 } });
export function model(name = "loaded") {
  const object = new THREE.Group(); object.name = name;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 4), new THREE.MeshStandardMaterial());
  mesh.position.set(1, 1, 0); object.add(mesh); return object;
}
export const tick = async () => { await Promise.resolve(); await Promise.resolve(); };
export function fixture(initial: RoomLayoutProp[], options: { box?: boolean; layout?: RoomLayout; progressive?: MapPropVisualContext["world"]["progressive"] } = {}) {
  const root = new THREE.Group(), layers = new OfficeMapSceneLayers(root), state = createMapPropVisualState();
  const loaded: { prop: RoomLayoutProp; ready(object: THREE.Group): void; fail(error: unknown): void }[] = [];
  const batches: { asset: string; ready(object: THREE.Group): void; fail(error: unknown): void; syncInstalled: boolean }[] = [];
  const geometry: { ready(): void; fail(error: unknown): void }[] = [];
  const released: THREE.Object3D[] = [], graphics: THREE.Object3D[] = [], registered: THREE.Object3D[] = [], unregistered: THREE.Object3D[] = [], releasedProxies: THREE.Object3D[] = [];
  const lightStates: (readonly RoomLayoutProp[])[] = [], events: string[] = [];
  let disposed = false, visible = true, sync: PropVisualSync | null = null;
  const context: MapPropVisualContext = {
    world: { roomLayout: options.layout ?? map(initial), mapWorld: { width: 60, depth: 60 }, standsAt: value => (value.elevation ?? 0) + 2,
      isDisposed: () => disposed, isVisible: () => visible, progressive: options.progressive },
    scene: { campusMapProps: root, mapSceneLayers: layers, roadsideScenery: new RoadsideSceneryVisibility(initial),
      cameraOcclusion: { register: object => { registered.push(object); }, unregister: object => { unregistered.push(object); } },
      boxModelInstances: { add: (_asset, position, rotation, id) => {
        const proxy = new THREE.Object3D() as THREE.Object3D & { release(): void };
        proxy.position.copy(position); proxy.rotation.y = rotation; proxy.userData.officeMapPropId = id;
        proxy.release = () => { releasedProxies.push(proxy); proxy.removeFromParent(); };
        root.add(proxy); return proxy;
      } },
    }, state,
    assets: { disposeObjectResources: object => { released.push(object); }, disposeGraphicsTree: object => { graphics.push(object); },
      models: { boxModelFor: asset => options.box ? `model:${asset}` : undefined,
        loadBoxModelGeometry: () => new Promise<void>((resolve, reject) => { geometry.push({ ready: resolve, fail: reject }); }),
        loadProp: (value, ready, fail) => { loaded.push({ prop: value, ready, fail }); },
        loadObjModel: (asset, ready, fail) => { batches.push({ asset, ready, fail, syncInstalled: sync !== null }); },
      },
    },
  };
  const props = { current: initial as readonly RoomLayoutProp[] };
  mountLiveMapProps(context, () => props.current, values => { lightStates.push(values); events.push("lights"); }, installed => { sync = installed; events.push("sync"); });
  return { root, layers, state, context, loaded, batches, geometry, released, graphics, registered, unregistered, releasedProxies, lightStates, events, props,
    sync: (values: RoomLayoutProp[]) => { props.current = values; sync!(map(values)); },
    start: (id: string) => state.deferredPropModelLoads.find(entry => entry.propId === id)?.start(),
    end: () => { disposed = true; }, visible: (next: boolean) => { visible = next; },
  };
}
