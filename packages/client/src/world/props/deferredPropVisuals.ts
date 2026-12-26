import * as THREE from "three";
import { ROOM_PROP_CATALOG, type RoomLayoutProp, type RoomPropDefinition } from "@gammyverse/shared";
import { StaticSceneGroup } from "../staticSceneGroup";
import { cacheLocalMatrix, cacheStaticModelLocalMatrices } from "../staticModelTransforms";
import { fitPropModelToFootprint, normalizePropModel } from "./propModelFit";
import type { MapPropVisualContext, PropHandle } from "./mapPropVisualState";

export function addDeferredPropVisual(prop: RoomLayoutProp, handle: PropHandle, catalog: RoomPropDefinition | undefined, instancedSceneryIds: ReadonlySet<string>, context: MapPropVisualContext) {
  const { world: { mapWorld, standsAt, isDisposed, isVisible }, scene: { boxModelInstances, campusMapProps, cameraOcclusion },
    state: { renderedPropScales, distanceCulledPropVisuals, furniturePieces, deferredPropModelLoads }, assets: { models, disposeObjectResources } } = context;
  // Driveable props are rendered by the vehicle layer so they can be
  // hidden while occupied and reappear at their last parked position.
  if (!catalog?.vehicleId && !instancedSceneryIds.has(prop.id)) {
    const position = new THREE.Vector3(prop.x + mapWorld.width / 2, standsAt(prop), prop.z + mapWorld.depth / 2);
    const deferredLoad = { propId: prop.id, position, started: false, start: () => {} };
    deferredLoad.start = () => {
      if (deferredLoad.started) return;
      deferredLoad.started = true;
      // Box-model props share one BatchedMesh across many models (props/boxModelInstances.ts): no per-prop draw call,
      // and no per-prop camera-occlusion fade (walls still fade).
      const boxModelId = models.boxModelFor(prop.asset);
      if (boxModelId) {
        const show = () => {
          if (isDisposed() || handle.removed) return;
          const proxy = boxModelInstances.add(boxModelId, position, prop.rotation, prop.id);
          proxy.visible = isVisible(prop);
          renderedPropScales.set(prop.id, 1);
          distanceCulledPropVisuals.push(proxy);
          handle.onRemove.push(() => {
            const culled = distanceCulledPropVisuals.indexOf(proxy);
            if (culled >= 0) distanceCulledPropVisuals.splice(culled, 1);
            renderedPropScales.delete(prop.id);
            proxy.release();
          });
        };
        void models.loadBoxModelGeometry(boxModelId).then(show).catch((error: unknown) => console.warn(`Could not build room prop ${prop.asset}.`, error));
        return;
      }
      models.loadProp(prop, (object) => {
        if (isDisposed() || handle.removed) { disposeObjectResources(object); return; }
        const definition = ROOM_PROP_CATALOG.find((item) => item.asset === prop.asset);
        if (!definition) { disposeObjectResources(object); return; }
        if (object.userData.pixelSprite || object.userData.realScale) renderedPropScales.set(prop.id, 1);
        else {
          normalizePropModel(object, definition.height);
          renderedPropScales.set(prop.id, fitPropModelToFootprint(object, prop.width, prop.depth));
        }
        // Keep the asset's centering offset local to a pivot at the saved prop
        // position. Applying rotation to the same object that carries the
        // offset rotates around its shifted origin and makes chairs/sofas
        // drift away from their collision footprint when rotated.
        const propPivot = new StaticSceneGroup();
        propPivot.position.copy(position);
        propPivot.rotation.y = prop.rotation;
        propPivot.userData.roomPropId = prop.id;
        propPivot.userData.officeMapPropId = prop.id;
        propPivot.userData.collision = prop.collision;
        object.userData.roomPropId = prop.id;
        object.userData.officeMapPropId = prop.id;
        object.userData.collision = prop.collision;
        propPivot.add(object);
        cacheStaticModelLocalMatrices(object);
        cacheLocalMatrix(propPivot);
        propPivot.visible = isVisible(prop);
        campusMapProps.add(propPivot);
        distanceCulledPropVisuals.push(propPivot);
        if (prop.collision) cameraOcclusion.register(propPivot);
        furniturePieces.push(propPivot);
        handle.onRemove.push(() => {
          propPivot.removeFromParent();
          cameraOcclusion.unregister(propPivot);
          const piece = furniturePieces.indexOf(propPivot);
          if (piece >= 0) furniturePieces.splice(piece, 1);
          const culled = distanceCulledPropVisuals.indexOf(propPivot);
          if (culled >= 0) distanceCulledPropVisuals.splice(culled, 1);
          renderedPropScales.delete(prop.id);
          disposeObjectResources(propPivot);
        });
      }, (error) => console.warn(`Could not load room prop ${prop.asset}.`, error));
    };
    deferredPropModelLoads.push(deferredLoad);
    handle.onRemove.push(() => { const pending = deferredPropModelLoads.indexOf(deferredLoad); if (pending >= 0) deferredPropModelLoads.splice(pending, 1); });
  }
}
