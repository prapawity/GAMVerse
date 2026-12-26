import { CAMPUS_WORLD, snapPropCenterToGrid, type ROOM_PROP_CATALOG, type RoomLayout } from "@gammyverse/shared";

const WALL_CLEARANCE_M = 0.1;

export function snapCampusPropPoint(
  point: { x: number; z: number },
  width: number,
  depth: number,
  rotation = 0,
  bounds: { width: number; depth: number } = { width: CAMPUS_WORLD.width, depth: CAMPUS_WORLD.depth },
) {
  const cos = Math.abs(Math.cos(rotation));
  const sin = Math.abs(Math.sin(rotation));
  const footprintWidth = Math.max(0, width) * cos + Math.max(0, depth) * sin;
  const footprintDepth = Math.max(0, depth) * cos + Math.max(0, width) * sin;
  return {
    x: snapPropCenterToGrid(point.x, footprintWidth, 0, bounds.width) ?? point.x,
    z: snapPropCenterToGrid(point.z, footprintDepth, 0, bounds.depth) ?? point.z,
  };
}

function snapCampusPropPointInZone(
  point: { x: number; z: number },
  width: number,
  depth: number,
  zone: { x: number; z: number; width: number; depth: number },
  bounds: { width: number; depth: number },
) {
  const minX = zone.x - zone.width / 2 + bounds.width / 2 + WALL_CLEARANCE_M;
  const maxX = zone.x + zone.width / 2 + bounds.width / 2 - WALL_CLEARANCE_M;
  const minZ = zone.z - zone.depth / 2 + bounds.depth / 2 + WALL_CLEARANCE_M;
  const maxZ = zone.z + zone.depth / 2 + bounds.depth / 2 - WALL_CLEARANCE_M;
  const x = snapPropCenterToGrid(point.x, width, minX, maxX);
  const z = snapPropCenterToGrid(point.z, depth, minZ, maxZ);
  return x === null || z === null ? null : { x, z };
}

/** Editor points are measured from the north-west corner in both views. */
export function placementGrid(roomLayout: RoomLayout | null, mapWorld: { width: number; depth: number }) {
  return (point: { x: number; z: number }, item: (typeof ROOM_PROP_CATALOG)[number]) => {
    if (item.placementClass === "small") return point;
    const zones = roomLayout?.zones ?? [];
    const localX = point.x - mapWorld.width / 2;
    const localZ = point.z - mapWorld.depth / 2;
    const containingZone = zones
      .filter((zone) => Math.abs(localX - zone.x) <= zone.width / 2 && Math.abs(localZ - zone.z) <= zone.depth / 2)
      .sort((a, b) => a.width * a.depth - b.width * b.depth)[0];
    if (!containingZone) return snapCampusPropPoint(point, item.width, item.depth, 0, mapWorld);
    return snapCampusPropPointInZone(point, item.width, item.depth, containingZone, mapWorld);
  };
}
