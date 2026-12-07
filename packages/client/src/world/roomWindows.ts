import type { RoomLayoutDoor, RoomLayoutWall, RoomLayoutZone } from "@gammyverse/shared";

/** How far past a wall we look for a neighbouring room, and the share of free (non-shared, door-less) walls that get glazed. */
const NEIGHBOUR_PROBE_M = 0.6;
const FREE_WALL_WINDOW_SHARE = 0.6;
const WINDOWED_ZONE_KINDS: ReadonlySet<RoomLayoutZone["kind"]> = new Set(["private", "meeting"]);

/** Stable 0..1 value per string, so a room keeps the same windows on every load and for every visitor. */
function hash01(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

/** True when another room sits right behind this wall (the two rooms are back to back). */
export function wallBacksOntoRoom(wall: RoomLayoutWall, owner: RoomLayoutZone, zones: readonly RoomLayoutZone[]) {
  const horizontal = wall.axis === "horizontal";
  const ownerCentre = horizontal ? owner.z : owner.x; // zones and walls are stored by their centre
  const across = horizontal ? wall.z : wall.x;
  const outside = across + Math.sign(across - ownerCentre || 1) * NEIGHBOUR_PROBE_M;
  const along = horizontal ? wall.x : wall.z;
  const from = along - wall.length / 2 + 0.2, to = along + wall.length / 2 - 0.2;
  return zones.some((zone) => {
    if (zone.id === owner.id) return false;
    const [lo, hi, aLo, aHi] = horizontal
      ? [zone.z - zone.depth / 2, zone.z + zone.depth / 2, zone.x - zone.width / 2, zone.x + zone.width / 2]
      : [zone.x - zone.width / 2, zone.x + zone.width / 2, zone.z - zone.depth / 2, zone.z + zone.depth / 2];
    return outside > lo && outside < hi && aHi > from && aLo < to;
  });
}

/**
 * Picks which room walls are glazed. The entrance wall always is; every other wall that does not back onto another
 * room (corner rooms' side walls, rooms with an open back) is glazed for a stable per-wall share, so rooms differ.
 */
export function roomWallHasWindow(wall: RoomLayoutWall, owner: RoomLayoutZone | undefined, zones: readonly RoomLayoutZone[], doors: readonly RoomLayoutDoor[]) {
  if (!owner || !WINDOWED_ZONE_KINDS.has(owner.kind)) return false;
  if (doors.some((door) => door.wallId === wall.id)) return owner.kind === "private";
  if (wallBacksOntoRoom(wall, owner, zones)) return false;
  return hash01(`${owner.id}|${wall.id}`) < FREE_WALL_WINDOW_SHARE;
}
