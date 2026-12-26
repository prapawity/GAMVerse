import * as THREE from "three";
import { roomPropCollisionFootprint, type RoomLayoutProp, type RoomPropDefinition } from "@gammyverse/shared";
import { createMapPropHitTarget } from "../mapPropHitTargets";
import type { MapPropVisualContext, PropHandle } from "./mapPropVisualState";

function trackVehicleHandle(context: MapPropVisualContext, propId: string, object: THREE.Object3D) {
  const handles = context.state.movableVehicleEditHandles.get(propId) ?? [];
  handles.push(object);
  context.state.movableVehicleEditHandles.set(propId, handles);
}
export function addPropSelectionTargets(prop: RoomLayoutProp, handle: PropHandle, catalog: RoomPropDefinition | undefined, context: MapPropVisualContext) {
  const { world: { mapWorld, standsAt }, scene: { mapSceneLayers }, state: { mapPropSelectionHighlights } } = context;
  if (catalog) {
    // Raycasting the visible GLTF surface is unreliable across the prop
    // library: some tables and shelves have open frames or uneven tops.
    // Add a non-rendering, catalog-sized top plane so small props and
    // shelves can consistently target the same support height used by
    // shared validation. Small props intentionally do not become
    // supports, so multiple tabletop items may overlap/stack freely.
    if (catalog.supportsPlacement || catalog.placementClass === "shelf") {
      const supportSurface = new THREE.Group();
      supportSurface.position.set(
        prop.x + mapWorld.width / 2,
        standsAt(prop) + catalog.height + 0.006,
        prop.z + mapWorld.depth / 2,
      );
      supportSurface.rotation.y = prop.rotation;
      supportSurface.userData.officeMapPropId = prop.id;
      const supportPlane = createMapPropHitTarget(
        new THREE.PlaneGeometry(prop.width, prop.depth),
        prop.id, "support",
      );
      supportPlane.rotation.x = -Math.PI / 2;
      supportSurface.add(supportPlane);
      mapSceneLayers.pickTargets.add(supportSurface);
      handle.objects.push(supportSurface);
    }
    // The saved collision shape is axis-aligned after rotating the prop.
    // Use that exact footprint for selection feedback so the orange frame
    // no longer turns with the mesh or disagrees with the green blocker.
    const collisionFootprint = roomPropCollisionFootprint(prop);
    const tabletopItem = catalog.placementClass === "small";
    const selectionHeight = tabletopItem ? catalog.height : Math.max(0.18, catalog.height);
    const dragHeight = tabletopItem ? catalog.height : Math.max(0.25, catalog.height);
    const selection = new THREE.Group();
    selection.position.set(prop.x + mapWorld.width / 2, standsAt(prop), prop.z + mapWorld.depth / 2);
    selection.visible = false;
    selection.userData.officeMapPropId = prop.id;
    selection.userData.mapPropSelection = true;
    if (catalog.vehicleId) trackVehicleHandle(context, prop.id, selection);
    const selectedFootprint = new THREE.Mesh(
      new THREE.BoxGeometry(collisionFootprint.width, tabletopItem ? 0.006 : 0.035, collisionFootprint.depth),
      new THREE.MeshBasicMaterial({ color: "#ffb703", transparent: true, opacity: 0.22, depthWrite: false }),
    );
    selectedFootprint.position.y = tabletopItem ? 0.008 : 0.055;
    selectedFootprint.renderOrder = 5;
    const selectedBounds = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(collisionFootprint.width, selectionHeight, collisionFootprint.depth)),
      new THREE.LineBasicMaterial({ color: "#fb8500", depthTest: false }),
    );
    selectedBounds.position.y = selectionHeight / 2;
    selectedBounds.renderOrder = 6;
    selection.add(selectedFootprint, selectedBounds);
    mapSceneLayers.selections.add(selection);
    mapPropSelectionHighlights.set(prop.id, selection);
    handle.objects.push(selection);
    handle.onRemove.push(() => { if (mapPropSelectionHighlights.get(prop.id) === selection) mapPropSelectionHighlights.delete(prop.id); });
    // Give Move mode a generous, invisible hit target matching the
    // prop's actual footprint. Many models (chairs, screens, plants)
    // have sparse geometry, so raycasting only the visible mesh makes
    // it feel like the prop jumps or refuses to follow the cursor.
    const dragTarget = createMapPropHitTarget(
      new THREE.BoxGeometry(collisionFootprint.width, dragHeight, collisionFootprint.depth),
      prop.id, "drag",
    );
    dragTarget.position.set(
      prop.x + mapWorld.width / 2,
      standsAt(prop) + dragHeight / 2,
      prop.z + mapWorld.depth / 2,
    );
    if (catalog.vehicleId) trackVehicleHandle(context, prop.id, dragTarget);
    mapSceneLayers.pickTargets.add(dragTarget);
    handle.objects.push(dragTarget);
  }
}

export function addPropCollisionOverlays(prop: RoomLayoutProp, handle: PropHandle, catalog: RoomPropDefinition | undefined, context: MapPropVisualContext) {
  const { world: { mapWorld, standsAt }, scene: { mapSceneLayers }, state: { distanceCulledPropVisuals } } = context;
  if (prop.collision && !prop.elevation) {
    // Keep the in-world proxy identical to the server's axis-aligned blocker.
    const { width: blockerWidth, depth: blockerDepth } = roomPropCollisionFootprint(prop);
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(blockerWidth, 0.018, blockerDepth),
      new THREE.MeshBasicMaterial({ color: "#42d982", transparent: true, opacity: 0.16, depthWrite: false }),
    );
    proxy.position.set(prop.x + mapWorld.width / 2, standsAt(prop) + 0.025, prop.z + mapWorld.depth / 2);
    proxy.userData.roomPropId = prop.id;
    proxy.userData.officeMapPropId = prop.id;
    proxy.userData.mapCollisionOverlay = true;
    proxy.userData.collision = true;
    if (catalog?.vehicleId) trackVehicleHandle(context, prop.id, proxy);
    mapSceneLayers.collisionOverlays.add(proxy);
    distanceCulledPropVisuals.push(proxy);
    handle.objects.push(proxy); handle.cullable.push(proxy);
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(blockerWidth, 0.02, blockerDepth)),
      new THREE.LineBasicMaterial({ color: "#26b866" }),
    );
    outline.position.set(prop.x + mapWorld.width / 2, standsAt(prop) + 0.04, prop.z + mapWorld.depth / 2);
    outline.userData.officeMapPropId = prop.id;
    outline.userData.mapCollisionOverlay = true;
    if (catalog?.vehicleId) trackVehicleHandle(context, prop.id, outline);
    mapSceneLayers.collisionOverlays.add(outline);
    distanceCulledPropVisuals.push(outline);
    handle.objects.push(outline); handle.cullable.push(outline);
  }
}
