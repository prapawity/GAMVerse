import { ROOM_PROP_CATALOG, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { diffProps, isIncrementalProp } from "./incrementalProps";
import { changedSceneryGroups, planScenery } from "./sceneryPlan";
import { addPropCollisionOverlays, addPropSelectionTargets } from "./propEditVisuals";
import { addDeferredPropVisual } from "./deferredPropVisuals";
import { createSceneryBatches } from "./sceneryBatches";
import type { MapPropVisualContext, PropHandle } from "./mapPropVisualState";

/** Scenery has box models; the existing sprite branch stays inactive. */
const NO_SCENERY_SPRITE = (_asset: string): { file: string } | undefined => undefined;
const catalogByAsset = new Map<string, (typeof ROOM_PROP_CATALOG)[number]>();
for (const item of ROOM_PROP_CATALOG) if (!catalogByAsset.has(item.asset)) catalogByAsset.set(item.asset, item);
export type PropVisualSync = (layout: RoomLayout | null) => void;

/** Own incremental map-prop changes while the caller retains render collections and teardown order. */
export function mountLiveMapProps(context: MapPropVisualContext, getProps: () => readonly RoomLayoutProp[], showLights: (props: readonly RoomLayoutProp[]) => void, onSync: (sync: PropVisualSync) => void) {
  const { world: { roomLayout }, scene: { roadsideScenery }, state: { distanceCulledPropVisuals } } = context;
  let sceneryPlan = planScenery(getProps(), roomLayout.zones, NO_SCENERY_SPRITE);
  const instancedSceneryIds = sceneryPlan.instancedIds;
  const propHandles = new Map<string, PropHandle>();
  const addPropVisuals = (prop: RoomLayoutProp) => {
    const catalog = catalogByAsset.get(prop.asset);
    // Saved road tiles stay suppressed when the roadway network owns their surface.
    if (roomLayout.roadways?.length && catalog?.group === "Roads · Tiles") return;
    const handle: PropHandle = { removed: false, objects: [], cullable: [], onRemove: [] };
    propHandles.set(prop.id, handle);
    addPropSelectionTargets(prop, handle, catalog, context);
    addDeferredPropVisual(prop, handle, catalog, instancedSceneryIds, context);
    addPropCollisionOverlays(prop, handle, catalog, context);
  };
  const removePropVisuals = (propId: string) => {
    const handle = propHandles.get(propId);
    if (!handle) return;
    propHandles.delete(propId);
    handle.removed = true;
    for (const cleanup of handle.onRemove) cleanup();
    for (const object of handle.cullable) {
      const index = distanceCulledPropVisuals.indexOf(object);
      if (index >= 0) distanceCulledPropVisuals.splice(index, 1);
    }
    for (const object of handle.objects) { object.removeFromParent(); context.assets.disposeGraphicsTree(object); }
  };
  const initialProps = getProps();
  const pendingInitial = new Set<string>();
  for (const prop of initialProps) {
    if (!context.world.progressive) { addPropVisuals(prop); continue; }
    pendingInitial.add(prop.id);
    context.world.progressive.enqueue(`prop:${prop.id}`, prop, () => {
      if (context.world.isDisposed() || !pendingInitial.delete(prop.id)) return;
      addPropVisuals(prop);
    }, true);
  }
  let appliedProps: readonly RoomLayoutProp[] = initialProps;
  const layoutHasRoadways = Boolean(roomLayout.roadways?.length);
  const incrementalOnly = (props: readonly RoomLayoutProp[]) => props.filter((prop) => isIncrementalProp(prop, layoutHasRoadways));
  let syncScenery: (props: readonly RoomLayoutProp[]) => void = () => {};
  onSync((next) => {
    const nextProps = next?.props ?? [];
    const pendingChanges = diffProps(appliedProps, nextProps);
    for (const id of [...pendingChanges.removed, ...pendingChanges.changed.map(prop => prop.id)]) {
      pendingInitial.delete(id); context.world.progressive?.cancel(`prop:${id}`);
    }
    const diff = diffProps(incrementalOnly(appliedProps), incrementalOnly(nextProps));
    appliedProps = nextProps;
    for (const id of [...diff.removed, ...diff.changed.map((prop) => prop.id)]) {
      removePropVisuals(id); roadsideScenery.forget(id);
    }
    for (const prop of [...diff.changed, ...diff.added]) { addPropVisuals(prop); roadsideScenery.track(prop); }
    syncScenery(nextProps);
    showLights(nextProps);
  });
  const { clearSceneryBatch, buildSceneryBatch } = createSceneryBatches(context);
  for (const group of sceneryPlan.groups.values()) buildSceneryBatch(group);
  syncScenery = (props) => {
    const next = planScenery(props, roomLayout.zones, NO_SCENERY_SPRITE);
    const changed = changedSceneryGroups(sceneryPlan, next);
    if (!changed.size) return;
    // Props that move between "batched" and "drawn on their own" swap renderers.
    const moved = [...new Set([...sceneryPlan.instancedIds, ...next.instancedIds])].filter((id) => sceneryPlan.instancedIds.has(id) !== next.instancedIds.has(id));
    sceneryPlan = next;
    instancedSceneryIds.clear();
    for (const id of next.instancedIds) instancedSceneryIds.add(id);
    for (const key of changed) { clearSceneryBatch(key); const group = next.groups.get(key); if (group) buildSceneryBatch(group); }
    const byId = new Map(props.map((prop) => [prop.id, prop]));
    for (const id of moved) {
      pendingInitial.delete(id); context.world.progressive?.cancel(`prop:${id}`);
      removePropVisuals(id); const prop = byId.get(id); if (prop) addPropVisuals(prop);
    }
  };
}
