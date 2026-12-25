import { FLOOR_LOOKS, groundHeight, type RoomLayout, type RoomLayoutWall } from "@gammyverse/shared";
import { groupTeamZones } from "../../teamZones";

// Finds the houses of a map: floors with walls around them. Only they get a roof.

/** A house in map coordinates (the middle of the map is 0, 0). Rooms that share a wall are one house. */
export type House = { x: number; z: number; width: number; depth: number; baseY: number; topY: number; rooms: number; shared: boolean };
export type HouseDoor = { x: number; z: number; /** Direction out of the house: one of ±x, ±z. */ out: readonly [number, number]; widthM: number; topY: number; wallThicknessM: number; label: string; open: boolean };
type Rect = { left: number; right: number; top: number; bottom: number };
type Room = Rect & { baseY: number; topY: number; shared: boolean };

const MIN_ROOM_M = 2.4, WALL_REACH_M = 0.45, WALLED_SIDE = 0.65, MIN_WALLED_SIDES = 4, SAME_LINE_M = 0.35, SAME_LEVEL_M = 0.05;
const rectOf = ({ x, z, width, depth }: { x: number; z: number; width: number; depth: number }): Rect => ({ left: x - width / 2, right: x + width / 2, top: z - depth / 2, bottom: z + depth / 2 });
const contains = (outer: Rect, inner: Rect, slack = SAME_LINE_M) => inner.left >= outer.left - slack && inner.right <= outer.right + slack && inner.top >= outer.top - slack && inner.bottom <= outer.bottom + slack;
const near = (a: number, b: number, reach = SAME_LINE_M) => Math.abs(a - b) <= reach;

/** How much of a side has a wall along it, and how high that wall is. Doorways count as wall. */
function wallAlong(walls: readonly RoomLayoutWall[], axis: RoomLayoutWall["axis"], line: number, from: number, to: number): { share: number; height: number } {
  let covered = 0, height = 0;
  for (const wall of walls) {
    if (wall.axis !== axis) continue;
    const across = axis === "horizontal" ? wall.z : wall.x, along = axis === "horizontal" ? wall.x : wall.z;
    if (!near(across, line, WALL_REACH_M)) continue;
    const overlap = Math.min(to, along + wall.length / 2) - Math.max(from, along - wall.length / 2);
    if (overlap > 0) { covered += overlap; height = Math.max(height, wall.height); }
  }
  return { share: covered / Math.max(0.01, to - from), height };
}

function roomsOf(layout: RoomLayout): Room[] {
  const heightAt = groundHeight(layout);
  const places = [
    ...(layout.floors ?? []).filter((floor) => FLOOR_LOOKS[floor.look].place === "indoor" && floor.shape !== "round").map((floor) => ({ rect: rectOf(floor), shared: false })),
    ...layout.zones.filter((zone) => zone.kind !== "private").map((zone) => ({ rect: rectOf(zone), shared: true })),
  ].filter(({ rect }) => Math.min(rect.right - rect.left, rect.bottom - rect.top) >= MIN_ROOM_M);
  const rooms: Room[] = [];
  for (const { rect } of places) {
    const sides = [wallAlong(layout.walls, "horizontal", rect.top, rect.left, rect.right), wallAlong(layout.walls, "horizontal", rect.bottom, rect.left, rect.right),
      wallAlong(layout.walls, "vertical", rect.left, rect.top, rect.bottom), wallAlong(layout.walls, "vertical", rect.right, rect.top, rect.bottom)];
    if (sides.filter((side) => side.share >= WALLED_SIDE).length < MIN_WALLED_SIDES) continue;
    const baseY = heightAt((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2);
    // A meeting room that fills its house belongs to everybody.
    const shared = layout.zones.some((zone) => zone.kind === "meeting" && zone.width * zone.depth > 0.6 * (rect.right - rect.left) * (rect.bottom - rect.top) && contains(rect, rectOf(zone)));
    rooms.push({ ...rect, baseY, topY: baseY + Math.max(...sides.map((side) => side.height)), shared });
  }
  return rooms.filter((room, i) => !rooms.some((other, j) => i !== j && contains(other, room) && (!contains(room, other) || j < i)));
}

/** Two rooms side by side under one roof, if together they still are a rectangle. */
function joined(a: Room, b: Room): Room | null {
  if (!near(a.baseY, b.baseY, SAME_LEVEL_M) || !near(a.topY, b.topY, SAME_LEVEL_M) || a.shared !== b.shared) return null;
  const sameRow = near(a.top, b.top) && near(a.bottom, b.bottom) && (near(a.right, b.left) || near(b.right, a.left)), sameColumn = near(a.left, b.left) && near(a.right, b.right) && (near(a.bottom, b.top) || near(b.bottom, a.top));
  if (!sameRow && !sameColumn) return null;
  return { ...a, left: Math.min(a.left, b.left), right: Math.max(a.right, b.right), top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom) };
}

export function findHouses(layout: RoomLayout): House[] {
  const open = roomsOf(layout).map((room) => ({ room, rooms: 1 }));
  for (let i = 0; i < open.length; i += 1) for (let j = i + 1; j < open.length; j += 1) {
    const both = joined(open[i]!.room, open[j]!.room);
    if (!both) continue;
    open[i] = { room: both, rooms: open[i]!.rooms + open[j]!.rooms };
    open.splice(j, 1);
    j = i;
  }
  return open.map(({ room, rooms }) => ({ x: (room.left + room.right) / 2, z: (room.top + room.bottom) / 2, width: room.right - room.left, depth: room.bottom - room.top, baseY: room.baseY, topY: room.topY, rooms, shared: room.shared }));
}

/** The number of the house that somebody is in, -1 outdoors. */
export function houseAt(houses: readonly House[], { x, z }: { x: number; z: number }): number {
  return houses.findIndex((house) => Math.abs(x - house.x) <= house.width / 2 && Math.abs(z - house.z) <= house.depth / 2);
}

/** The name people know a place by: the team whose desks are there, or else the largest named room. */
export function placeName(layout: Pick<RoomLayout, "zones">, x: number, z: number, house: Rect): string {
  for (const team of groupTeamZones(layout.zones).teams) if (team.x > house.left && team.x < house.right && team.z > house.top && team.z < house.bottom) return team.label;
  const here = layout.zones.filter((zone) => { const rect = rectOf(zone); return x > rect.left - 0.6 && x < rect.right + 0.6 && z > rect.top - 0.6 && z < rect.bottom + 0.6; }).sort((a, b) => b.width * b.depth - a.width * a.depth);
  return here[0]?.name ?? "";
}

/** The doors that lead out of the houses, each with the name of the place behind it. */
export function houseDoors(layout: RoomLayout, houses: readonly House[]): HouseDoor[] {
  const walls = new Map(layout.walls.map((wall) => [wall.id, wall]));
  return layout.doors.flatMap((door): HouseDoor[] => {
    const wall = walls.get(door.wallId);
    if (!wall) return [];
    const flat = wall.axis === "horizontal", x = wall.x + (flat ? door.offset : 0), z = wall.z + (flat ? 0 : door.offset);
    for (const house of houses) {
      const rect = rectOf(house), inside = x > rect.left - WALL_REACH_M && x < rect.right + WALL_REACH_M && z > rect.top - WALL_REACH_M && z < rect.bottom + WALL_REACH_M;
      const edge = flat ? near(z, rect.top, WALL_REACH_M) || near(z, rect.bottom, WALL_REACH_M) : near(x, rect.left, WALL_REACH_M) || near(x, rect.right, WALL_REACH_M);
      if (!inside || !edge) continue;
      const out: readonly [number, number] = flat ? [0, Math.sign(z - house.z) || 1] : [Math.sign(x - house.x) || 1, 0];
      return [{ x, z, out, widthM: door.width, topY: house.topY, wallThicknessM: wall.thickness, label: placeName(layout, x - out[0] * 0.8, z - out[1] * 0.8, rect), open: door.kind === "opening" }];
    }
    return [];
  });
}
