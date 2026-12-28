import { FLOOR_LOOKS } from "./surfaces/floorLooks.js";
import { groundHeight } from "./surfaces/groundPlan.js";
import type { RoomLayout, RoomLayoutWall } from "./roomLayout.js";

// Finds the houses of a map: floors with walls around them. Only they get a roof.

/**
 * A roofed rectangle in map coordinates (the middle of the map is 0, 0). Rooms that share a wall and form a rectangle are
 * one. A house with wings or a bay has several, all with the same `building`.
 */
export type House = { building: number; x: number; z: number; width: number; depth: number; baseY: number; topY: number; rooms: number; shared: boolean };

export type Rect = { left: number; right: number; top: number; bottom: number };
type Room = Rect & { baseY: number; topY: number; shared: boolean };

export const MIN_ROOM_M = 2.4, MIN_BAY_M = 1.2, SIDE_SAMPLES = 40, WALL_REACH_M = 0.45, WALLED_SIDE = 0.65, SAME_LINE_M = 0.35, SAME_LEVEL_M = 0.05;
export const rectOf = ({ x, z, width, depth }: { x: number; z: number; width: number; depth: number }): Rect => ({ left: x - width / 2, right: x + width / 2, top: z - depth / 2, bottom: z + depth / 2 });
const contains = (outer: Rect, inner: Rect, slack = SAME_LINE_M) => inner.left >= outer.left - slack && inner.right <= outer.right + slack && inner.top >= outer.top - slack && inner.bottom <= outer.bottom + slack;
export const near = (a: number, b: number, reach = SAME_LINE_M) => Math.abs(a - b) <= reach;

/** How much of a side is closed by walls or by another room of the house, and how high its walls are. Doorways count as wall. */
function closedAlong(walls: readonly RoomLayoutWall[], rooms: readonly Rect[], axis: RoomLayoutWall["axis"], line: number, from: number, to: number, out: number): { share: number; height: number; joins: boolean } {
  const flat = axis === "horizontal", length = Math.max(0.01, to - from);
  const along = walls.filter((wall) => wall.axis === axis && near(flat ? wall.z : wall.x, line, WALL_REACH_M)).map((wall) => ({ from: (flat ? wall.x : wall.z) - wall.length / 2, to: (flat ? wall.x : wall.z) + wall.length / 2, height: wall.height })).filter((wall) => wall.to > from && wall.from < to);
  const beside = rooms.filter((room) => near(flat ? (out < 0 ? room.bottom : room.top) : (out < 0 ? room.right : room.left), line, WALL_REACH_M)).map((room) => (flat ? { from: room.left, to: room.right } : { from: room.top, to: room.bottom }));
  let closed = 0, joined = 0;
  for (let i = 0; i < SIDE_SAMPLES; i += 1) {
    const at = from + ((i + 0.5) / SIDE_SAMPLES) * length, covers = (part: { from: number; to: number }) => at > part.from && at < part.to, wall = along.some(covers), room = !wall && beside.some(covers);
    if (wall || room) closed += 1;
    if (room) joined += 1;
  }
  return { share: closed / SIDE_SAMPLES, height: Math.max(0, ...along.map((wall) => wall.height)), joins: joined > 0 };
}

const sidesOfRoom = (walls: readonly RoomLayoutWall[], rooms: readonly Rect[], rect: Rect) => [
  closedAlong(walls, rooms, "horizontal", rect.top, rect.left, rect.right, -1), closedAlong(walls, rooms, "horizontal", rect.bottom, rect.left, rect.right, 1),
  closedAlong(walls, rooms, "vertical", rect.left, rect.top, rect.bottom, -1), closedAlong(walls, rooms, "vertical", rect.right, rect.top, rect.bottom, 1),
];

function roomsOf(layout: RoomLayout): Room[] {
  const heightAt = groundHeight(layout), smallest = (rect: Rect) => Math.min(rect.right - rect.left, rect.bottom - rect.top);
  const middleY = (rect: Rect) => heightAt((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2);
  let places = [
    ...(layout.floors ?? []).filter((floor) => FLOOR_LOOKS[floor.look].place === "indoor" && floor.shape !== "round"),
    ...layout.zones.filter((zone) => zone.kind !== "private"),
  ].map((place) => { const rect = rectOf(place); return { rect, baseY: middleY(rect) }; }).filter(({ rect }) => smallest(rect) >= MIN_BAY_M);
  // A wing is a room only as long as the room it opens to is one, so this repeats until nothing falls away.
  const sidesOf = (place: (typeof places)[number]) => sidesOfRoom(layout.walls, places.filter((other) => other !== place && near(other.baseY, place.baseY, SAME_LEVEL_M)).map(({ rect }) => rect), place.rect);
  for (let before = -1; before !== places.length;) {
    before = places.length;
    places = places.filter((place) => { const sides = sidesOf(place); return sides.every((side) => side.share >= WALLED_SIDE) && (smallest(place.rect) >= MIN_ROOM_M || sides.some((side) => side.joins)); });
  }
  const rooms: Room[] = places.map((place) => {
    const { rect, baseY } = place;
    // A meeting room that fills its house belongs to everybody.
    const shared = layout.zones.some((zone) => zone.kind === "meeting" && zone.width * zone.depth > 0.6 * (rect.right - rect.left) * (rect.bottom - rect.top) && contains(rect, rectOf(zone)));
    return { ...rect, baseY, topY: baseY + Math.max(...sidesOf(place).map((side) => side.height)), shared };
  });
  return rooms.filter((room, i) => !rooms.some((other, j) => i !== j && contains(other, room) && (!contains(room, other) || j < i)));
}

/** Gives rooms that open to each other the same number. */
function buildings(layout: RoomLayout, rooms: readonly Room[]): number[] {
  const numbers = rooms.map((_, i) => i);
  rooms.forEach((room, i) => rooms.forEach((other, j) => {
    if (j <= i || numbers[i] === numbers[j] || !near(room.baseY, other.baseY, SAME_LEVEL_M) || !sidesOfRoom(layout.walls, [other], room).some((side) => side.joins)) return;
    const from = numbers[j]!, to = numbers[i]!;
    numbers.forEach((number, k) => { if (number === from) numbers[k] = to; });
  }));
  return numbers;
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
  const numbers = buildings(layout, open.map(({ room }) => room));
  return open.map(({ room, rooms }, i) => ({ building: numbers[i]!, x: (room.left + room.right) / 2, z: (room.top + room.bottom) / 2, width: room.right - room.left, depth: room.bottom - room.top, baseY: room.baseY, topY: room.topY, rooms, shared: room.shared }));
}

/** The number of the house that somebody is in, -1 outdoors. */
export function houseAt(houses: readonly House[], { x, z }: { x: number; z: number }): number {
  return houses.findIndex((house) => Math.abs(x - house.x) <= house.width / 2 && Math.abs(z - house.z) <= house.depth / 2);
}

/** The building that somebody is in, -1 outdoors. Its wings and its bay are one building. */
export const buildingAt = (houses: readonly House[], at: { x: number; z: number }): number => houses[houseAt(houses, at)]?.building ?? -1;

/** A floor can span several rooms. Split at full-width partitions before assigning voice groups.
 * Each pass cuts one rectangle, so T-shaped partitions can be resolved after their supporting wall. */
function partitionRooms(layout: RoomLayout, rooms: Room[]) {
  for (let i = 0; i < rooms.length; i++) {
    const room = rooms[i]!;
    for (const wall of layout.walls) {
      const flat = wall.axis === "horizontal";
      const line = flat ? wall.z : wall.x;
      const from = flat ? room.left : room.top, to = flat ? room.right : room.bottom;
      if (line <= (flat ? room.top : room.left) + WALL_REACH_M || line >= (flat ? room.bottom : room.right) - WALL_REACH_M) continue;
      const middle = flat ? wall.x : wall.z;
      if (middle - wall.length / 2 > from + WALL_REACH_M || middle + wall.length / 2 < to - WALL_REACH_M) continue;
      rooms[i] = flat ? { ...room, bottom: line } : { ...room, right: line };
      rooms.push(flat ? { ...room, top: line } : { ...room, left: line });
      i--;
      break;
    }
  }
  return rooms;
}

export function voiceAreas(layout: RoomLayout) {
  const rooms = partitionRooms(layout, roomsOf(layout));
  const ids = buildings(layout, rooms);
  return [
    ...layout.zones.filter(zone => zone.kind === "restroom").map((zone, i) => ({ ...rectOf(zone), id: -1 - i })),
    ...rooms.map((room, i) => ({ ...room, id: ids[i]! })),
  ];
}

const voiceCache = new WeakMap<RoomLayout, ReturnType<typeof voiceAreas>>();

/** OfficeRoom grants membership. The client uses the same boundaries only to mix incoming audio. */
export function indoorVoiceRoomAt(layout: RoomLayout, point: { x: number; z: number }): number | undefined {
  let areas = voiceCache.get(layout);
  if (!areas) {
    areas = voiceAreas(layout);
    voiceCache.set(layout, areas);
  }
  return areas.find(area => point.x >= area.left && point.x <= area.right && point.z >= area.top && point.z <= area.bottom)?.id;
}
