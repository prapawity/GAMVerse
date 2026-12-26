import { ROOM_PROP_CATALOG, roomPropPlacementSupport, seatFacingRotation, snapPropCenterToGrid, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { moveSelection } from "../propSelection";
import { rotatedPropElevation } from "../propRotation";

export type PropPoint = { x: number; z: number; elevation?: number };
export type MapDimensions = { width: number; depth: number };
export type PropDefinition = (typeof ROOM_PROP_CATALOG)[number];
export type PlacementFeedback = {
  refused(prop: RoomLayoutProp, draft: readonly RoomLayoutProp[]): boolean;
  warn(prop: RoomLayoutProp, draft: readonly RoomLayoutProp[]): void;
};
const QUARTER_TURN_RAD = Math.PI / 2;
const FULL_TURN_RAD = Math.PI * 2;
const RAISED_PROP_MIN_HEIGHT_M = 0.001;

export function clampPropPoint(definition: PropDefinition, position: PropPoint, size: MapDimensions) {
  return {
    x: Math.max(-size.width / 2 + definition.width / 2, Math.min(size.width / 2 - definition.width / 2, position.x)),
    z: Math.max(-size.depth / 2 + definition.depth / 2, Math.min(size.depth / 2 - definition.depth / 2, position.z)),
  };
}
/** Support is resolved against the final clamped point and latest draft, never the preview's height. */
export function placeFurniture(current: RoomLayoutProp[], definition: PropDefinition, id: string, point: { x: number; z: number }, feedback: PlacementFeedback): RoomLayoutProp[] {
  const { asset } = definition, { x, z } = point;
  const support = roomPropPlacementSupport(current, asset, x, z);
  if (definition.placementClass === "small" && !definition.allowFloorPlacement && !support) return current;
  const elevation = support?.elevation ?? 0;
  const rotation = elevation > 0 ? 0 : seatFacingRotation({ asset, x, z }, current) ?? 0;
  const prop: RoomLayoutProp = { id, asset, x, z, rotation, collision: definition.collision, width: definition.width, depth: definition.depth, ...(elevation > 0 ? { elevation } : {}) };
  if (feedback.refused(prop, current)) return current;
  feedback.warn(prop, [...current, prop]);
  return [...current, prop];
}
/** Map-building placement deliberately keeps the map editor's lighter validation and fixed facing. */
export function placeBuilding(layout: RoomLayout, definition: PropDefinition, id: string, point: { x: number; z: number }): RoomLayout {
  const { asset } = definition, { x, z } = point, support = roomPropPlacementSupport(layout.props, asset, x, z);
  const elevation = support?.elevation ?? 0;
  const prop: RoomLayoutProp = { id, asset, x, z, rotation: 0, collision: definition.collision, width: definition.width, depth: definition.depth, ...(elevation > 0 ? { elevation } : {}) };
  return { ...layout, props: [...layout.props, prop] };
}
export function moveFurniture(current: RoomLayoutProp[], group: readonly string[], id: string, position: PropPoint, feedback: PlacementFeedback): RoomLayoutProp[] {
  if (group.length > 1 && group.includes(id)) {
    return moveSelection(current, group, id, position, (moved, others) => feedback.refused(moved, others.filter(other => other.id !== moved.id))) ?? current;
  }
  return current.map(prop => {
    if (prop.id !== id) return prop;
    const support = roomPropPlacementSupport(current.filter(item => item.id !== id), prop.asset, position.x, position.z, prop.rotation);
    const definition = ROOM_PROP_CATALOG.find(item => item.asset === prop.asset);
    if (definition?.placementClass === "small" && !definition.allowFloorPlacement && !support) return prop;
    const elevation = support?.elevation ?? 0;
    const moved = { ...prop, x: position.x, z: position.z, ...(elevation > 0 ? { elevation } : { elevation: undefined }) };
    if (feedback.refused(moved, current)) return prop;
    feedback.warn(moved, current.map(item => item.id === id ? moved : item));
    return moved;
  });
}
/** Furniture keeps a tabletop item's centre; map buildings always snap the turned footprint to the grid. */
function quarterTurnPoint(prop: RoomLayoutProp, size: MapDimensions, keepCenter: boolean) {
  const rotation = (prop.rotation + QUARTER_TURN_RAD) % FULL_TURN_RAD;
  const cos = Math.abs(Math.cos(rotation)), sin = Math.abs(Math.sin(rotation));
  const footprintWidth = prop.width * cos + prop.depth * sin, footprintDepth = prop.depth * cos + prop.width * sin;
  const snapCenter = (center: number, footprint: number, boundary: number) => snapPropCenterToGrid(center, footprint, 0, boundary) ?? center;
  return { rotation,
    x: keepCenter ? prop.x : snapCenter(prop.x + size.width / 2, footprintWidth, size.width) - size.width / 2,
    z: keepCenter ? prop.z : snapCenter(prop.z + size.depth / 2, footprintDepth, size.depth) - size.depth / 2 };
}
export function rotateFurniture(current: RoomLayoutProp[], id: string, size: MapDimensions, refused: PlacementFeedback["refused"]): RoomLayoutProp[] {
  return current.map(prop => {
    if (prop.id !== id) return prop;
    const tabletop = ROOM_PROP_CATALOG.find(item => item.asset === prop.asset)?.placementClass === "small";
    const { rotation, x, z } = quarterTurnPoint(prop, size, Boolean(tabletop));
    const support = roomPropPlacementSupport(current.filter(item => item.id !== id), prop.asset, x, z, rotation);
    const elevation = rotatedPropElevation(prop.elevation, support);
    if (elevation === null) return prop;
    const rotated = { ...prop, rotation, x, z, ...(elevation > 0 ? { elevation } : { elevation: undefined }) };
    return refused(rotated, current) ? prop : rotated;
  });
}
export function moveBuilding(layout: RoomLayout, id: string, position: PropPoint): RoomLayout {
  return { ...layout, props: layout.props.map(prop => {
    if (prop.id !== id) return prop;
    const support = roomPropPlacementSupport(layout.props.filter(item => item.id !== id), prop.asset, position.x, position.z, prop.rotation);
    const definition = ROOM_PROP_CATALOG.find(item => item.asset === prop.asset);
    if (definition?.placementClass === "small" && !support) return prop;
    const elevation = support?.elevation ?? 0;
    return { ...prop, x: position.x, z: position.z, ...(elevation > 0 ? { elevation } : { elevation: undefined }) };
  }) };
}
export function rotateBuilding(layout: RoomLayout, id: string, size: MapDimensions): RoomLayout {
  return { ...layout, props: layout.props.map(prop => {
    if (prop.id !== id) return prop;
    const { rotation, x, z } = quarterTurnPoint(prop, size, false);
    const wasElevated = (prop.elevation ?? 0) > RAISED_PROP_MIN_HEIGHT_M;
    const support = roomPropPlacementSupport(layout.props.filter(item => item.id !== id), prop.asset, x, z, rotation);
    if (wasElevated && !support) return prop;
    const elevation = support?.elevation ?? 0;
    return { ...prop, rotation, x, z, ...(elevation > 0 ? { elevation } : { elevation: undefined }) };
  }) };
}
