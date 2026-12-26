import { CAMPUS_WORLD, roomPropDefinition, roomPropPlacementSupport, type RoomLayoutProp } from "@gammyverse/shared";
import { cameraWheelEvent } from "../camera/cameraInput";
import type { WorldView } from "../controls/useWorldView";
import { placementGrid } from "../props/snapPlacement";
import type { WorldProps } from "../worldProps";
import type { Map2dListener } from "./Map2dRenderer";
import type { Map2dPoint } from "./map2dProjection";

/** Same grid and surface support as the 3D editor. Only the canvas origin differs. */
export function mapPlacement(layout: WorldProps["roomLayout"], asset: RoomLayoutProp["asset"], point: Map2dPoint, movingId?: string) {
  const dimensions = layout?.dimensions ?? CAMPUS_WORLD;
  const definition = roomPropDefinition(asset);
  if (!definition) return null;
  const { width, depth } = dimensions;
  const snapped = placementGrid(layout, dimensions)({ x: point.x + width / 2, z: point.z + depth / 2 }, definition);
  if (!snapped) return null;
  const x = snapped.x - width / 2,
    z = snapped.z - depth / 2;
  const props = layout?.props ?? [];
  const support = movingId ? props.filter((prop) => prop.id !== movingId) : props;
  return { x, z, elevation: roomPropPlacementSupport(support, asset, x, z)?.elevation ?? 0 };
}

export function officeMapInput(
  { cameraStateRef, current, dispatchCamera, tppMaxDistanceMRef }: WorldView,
  centerOn: (point: Map2dPoint) => void,
): Map2dListener {
  return {
    pan(center) {
      centerOn(center);
      if (cameraStateRef.current.following) dispatchCamera({ type: "manual-drag" });
    },
    zoom: (pxPerM) => dispatchCamera({ type: "map2d-scale", pxPerM }),
    zoomOverview: (delta) => dispatchCamera(cameraWheelEvent(cameraStateRef.current, delta, tppMaxDistanceMRef.current)),
    walk(destination) {
      const props = current.current;
      if (!props.buildMode && !props.mapEditMode) props.onAutoMove?.(destination);
    },
    selectPlayer: (id, x, y) => current.current.onSelectPlayer?.(id, x, y),
    editClick(point, picked, additive) {
      const props = current.current;
      if (!props.buildMode || props.mapEditMode) return;
      const asset = props.selectedAsset;
      const definition = asset && roomPropDefinition(asset);
      if (!asset || !definition) {
        props.onSelectMapItem?.(picked, { additive });
        return;
      }
      const at = mapPlacement(props.roomLayout, asset, point);
      if (!at) return;
      props.onPlaceProp?.(asset, at);
      if (!["Floor tiles", "Roads · Tiles", "Roads · Paths"].includes(definition.group ?? "")) props.onPlacementComplete?.();
    },
    editSelectBox(ids) {
      const props = current.current;
      if (props.buildMode && !props.mapEditMode) props.onSelectMapItems?.(ids, { additive: true });
    },
    editMove(id, point) {
      const props = current.current;
      if (!props.buildMode || props.mapEditMode) return;
      const prop = props.roomLayout?.props.find((item) => item.id === id);
      if (!prop) return;
      const at = mapPlacement(props.roomLayout, prop.asset, point, id);
      if (!at) return;
      if (id !== props.selectedMapItemId && !props.selectedMapItemIds?.includes(id)) props.onSelectMapItem?.(id);
      props.onMoveProp?.(id, at);
    },
  };
}
