import * as THREE from "three";
import { ROOM_PROP_CATALOG } from "@gammyverse/shared";
import { createInstancedSceneryBatches } from "../instancedScenery";
import type { SceneryGroup } from "./sceneryPlan";
import { fitPropModelToFootprint, normalizePropModel } from "./propModelFit";
import type { MapPropVisualContext } from "./mapPropVisualState";

/** Slots make a late model completion harmless after its batch was replaced or removed. */
export function createSceneryBatches(context: MapPropVisualContext) {
  const { world: { mapWorld, standsAt, isDisposed }, scene: { campusMapProps, roadsideScenery }, state: { furniturePieces },
    assets: { models: { loadObjModel }, disposeObjectResources } } = context;
  // Each scenery batch is rebuilt on its own when its placements change, so editing a tree does not rebuild the scene.
  const sceneryBatches = new Map<string, { objects: THREE.Object3D[]; ids: Set<string> }>();
  const clearSceneryBatch = (key: string) => {
    const current = sceneryBatches.get(key);
    if (!current) return;
    sceneryBatches.delete(key);
    context.world.progressive?.cancel(`scenery:${key}`);
    roadsideScenery.releaseInstances(current.ids);
    for (const object of current.objects) {
      object.removeFromParent();
      const index = furniturePieces.indexOf(object);
      if (index >= 0) furniturePieces.splice(index, 1);
      object.traverse((child) => { if (child instanceof THREE.InstancedMesh) child.dispose(); });
    }
  };
  const buildSceneryBatch = (group: SceneryGroup<{ file: string }>) => {
    const slot = { objects: [] as THREE.Object3D[], ids: new Set(group.props.map((prop) => prop.id)) };
    sceneryBatches.set(group.key, slot);
    const attach = (batches: THREE.Object3D[]) => {
      for (const batch of batches) { campusMapProps.add(batch); furniturePieces.push(batch); slot.objects.push(batch); }
    };
    if (group.kind === "sprite") return;
    const definition = ROOM_PROP_CATALOG.find((item) => item.asset === group.asset);
    if (!definition) return;
    const load = () => loadObjModel(group.asset, (template) => {
      if (isDisposed() || sceneryBatches.get(group.key) !== slot) { disposeObjectResources(template); return; }
      normalizePropModel(template, definition.height);
      fitPropModelToFootprint(template, definition.width, definition.depth);
      attach(createInstancedSceneryBatches(template, group.props.map((prop) => ({ ...prop, elevation: standsAt(prop) })), mapWorld, roadsideScenery));
    }, (error) => console.warn(`Could not load instanced scenery ${group.asset}.`, error));
    if (context.world.progressive) {
      // Scenery assets begin beside the other jobs, rather than compiling the entire forest on entry.
      const focus = context.world.initialFocus ?? { x: 0, z: 0 };
      const distance = (prop: { x: number; z: number }) => (prop.x - focus.x) ** 2 + (prop.z - focus.z) ** 2;
      const position = group.props.reduce<{ x: number; z: number } | undefined>((near, prop) => !near || distance(prop) < distance(near) ? prop : near, undefined) ?? focus;
      context.world.progressive.enqueue(`scenery:${group.key}`, position, () => {
        if (!isDisposed() && sceneryBatches.get(group.key) === slot) load();
      });
    } else load();
  };
  return { clearSceneryBatch, buildSceneryBatch };
}
