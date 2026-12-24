import type { RoomLayoutFloor } from "../roomLayout.js";
import { FLOOR_LOOKS } from "./floorLooks.js";

type Area = { west: number; east: number; north: number; south: number };
export type FloorBlocker = { x: number; z: number; width: number; depth: number; playerClearanceRadius: number };

/** Round floors are cut into strips of this depth. */
const STRIP_M = 0.5;
/** People may walk up to the shore: their feet stay dry, their shoulders may lean over the water. */
const SHORE_CLEARANCE_M = 0.12;
const MIN_SIZE_M = 0.05;

function areasOf(floor: RoomLayoutFloor): Area[] {
  const north = floor.z - floor.depth / 2, west = floor.x - floor.width / 2;
  if (floor.shape !== "round") return [{ west, east: west + floor.width, north, south: north + floor.depth }];
  const strips = Math.max(1, Math.round(floor.depth / STRIP_M)), depth = floor.depth / strips;
  return Array.from({ length: strips }, (_, i) => {
    const middle = ((i + 0.5) / strips) * 2 - 1, half = (floor.width / 2) * Math.sqrt(1 - middle * middle);
    return { west: floor.x - half, east: floor.x + half, north: north + i * depth, south: north + (i + 1) * depth };
  });
}

/** What is left of `area` outside of `hole`: up to four rectangles. */
function cutOut(area: Area, hole: Area): Area[] {
  const west = Math.max(area.west, hole.west), east = Math.min(area.east, hole.east), north = Math.max(area.north, hole.north), south = Math.min(area.south, hole.south);
  if (west >= east || north >= south) return [area];
  return [
    { ...area, south: north }, { ...area, north: south },
    { west: area.west, east: west, north, south }, { west: east, east: area.east, north, south },
  ].filter((part) => part.east - part.west > MIN_SIZE_M && part.south - part.north > MIN_SIZE_M);
}

/** Ground nobody can walk on, such as water. A floor laid over it later, such as a bridge, can be walked on. */
export function floorBlockers(floors: readonly RoomLayoutFloor[] | undefined): FloorBlocker[] {
  return (floors ?? []).flatMap((floor, i, all) => {
    if (!FLOOR_LOOKS[floor.look].blocks) return [];
    let areas = areasOf(floor);
    for (const cover of all.slice(i + 1)) if (!FLOOR_LOOKS[cover.look].blocks) for (const hole of areasOf(cover)) areas = areas.flatMap((area) => cutOut(area, hole));
    return areas.map((area) => ({ x: (area.west + area.east) / 2, z: (area.north + area.south) / 2, width: area.east - area.west, depth: area.south - area.north, playerClearanceRadius: SHORE_CLEARANCE_M }));
  });
}
