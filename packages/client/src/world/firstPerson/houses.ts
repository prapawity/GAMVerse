import { FLOOR_LOOKS, groundHeight, type RoomLayout, type RoomLayoutWall } from "@gammyverse/shared";
import { personSettings } from "../../settings/browserSettings";
import { tenTeamLabels, tenTeamPlaces, meetingSignLabel } from "../../tenTeamLabels";
import { groupTeamZones } from "../../teamZones";

// Finds the houses of a map: floors with walls around them. Only they get a roof.

/**
 * A roofed rectangle in map coordinates (the middle of the map is 0, 0). Rooms that share a wall and form a rectangle are
 * one. A house with wings or a bay has several, all with the same `building`.
 */
export type House = { building: number; x: number; z: number; width: number; depth: number; baseY: number; topY: number; rooms: number; shared: boolean };
export type HouseDoor = { x: number; z: number; /** Direction out of the house: one of ±x, ±z. */ out: readonly [number, number]; widthM: number; topY: number; wallThicknessM: number; label: string; labels?: Readonly<Record<"th" | "en", string>>; open: boolean };
type Rect = { left: number; right: number; top: number; bottom: number };
type Room = Rect & { baseY: number; topY: number; shared: boolean };

const MIN_ROOM_M = 2.4, MIN_BAY_M = 1.2, SIDE_SAMPLES = 40, WALL_REACH_M = 0.45, WALLED_SIDE = 0.65, SAME_LINE_M = 0.35, SAME_LEVEL_M = 0.05;
const rectOf = ({ x, z, width, depth }: { x: number; z: number; width: number; depth: number }): Rect => ({ left: x - width / 2, right: x + width / 2, top: z - depth / 2, bottom: z + depth / 2 });
const contains = (outer: Rect, inner: Rect, slack = SAME_LINE_M) => inner.left >= outer.left - slack && inner.right <= outer.right + slack && inner.top >= outer.top - slack && inner.bottom <= outer.bottom + slack;
const near = (a: number, b: number, reach = SAME_LINE_M) => Math.abs(a - b) <= reach;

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

/** The name people know a place by: the team whose desks are there, or else the largest named room. */
export function placeName(layout: Pick<RoomLayout, "zones"> & Partial<Pick<RoomLayout, "floors">>, x: number, z: number, house: readonly Rect[]): string {
  for (const team of groupTeamZones(layout.zones, layout.floors).teams) if (house.some((part) => team.x > part.left && team.x < part.right && team.z > part.top && team.z < part.bottom)) return team.label;
  const here = layout.zones.filter((zone) => { const rect = rectOf(zone); return x > rect.left - 0.6 && x < rect.right + 0.6 && z > rect.top - 0.6 && z < rect.bottom + 0.6; }).sort((a, b) => b.width * b.depth - a.width * a.depth);
  return here[0]?.name ?? "";
}

/** The doors that lead out of the houses, each with the name of the place behind it. */
export function houseDoors(layout: RoomLayout, houses: readonly House[]): HouseDoor[] {
  const walls = new Map(layout.walls.map((wall) => [wall.id, wall]));
  const english = new Map(tenTeamLabels(layout, "en")), thai = new Map(tenTeamLabels(layout, "th"));
  const meetingAliases = new Map(tenTeamPlaces(layout).map(place => [`${place.teamId}-table`, place.meetingId]));
  for (const place of tenTeamPlaces(layout)) if (place.meetingZone) {
    english.set(place.meetingId, meetingSignLabel(place.number, 0, "en", true));
    thai.set(place.meetingId, meetingSignLabel(place.number, 0, "th", true));
  }
  return layout.doors.flatMap((door): HouseDoor[] => {
    const wall = walls.get(door.wallId);
    if (!wall) return [];
    const flat = wall.axis === "horizontal", x = wall.x + (flat ? door.offset : 0), z = wall.z + (flat ? 0 : door.offset);
    for (const house of houses) {
      const rect = rectOf(house), inside = x > rect.left - WALL_REACH_M && x < rect.right + WALL_REACH_M && z > rect.top - WALL_REACH_M && z < rect.bottom + WALL_REACH_M;
      const edge = flat ? near(z, rect.top, WALL_REACH_M) || near(z, rect.bottom, WALL_REACH_M) : near(x, rect.left, WALL_REACH_M) || near(x, rect.right, WALL_REACH_M);
      if (!inside || !edge) continue;
      const out: readonly [number, number] = flat ? [0, Math.sign(z - house.z) || 1] : [Math.sign(x - house.x) || 1, 0];
      const id = door.id.endsWith("-door-front") ? door.id.slice(0, -"-door-front".length) : door.id.endsWith("-table-door-s") ? door.id.slice(0, -"-door-s".length) : "";
      const shownId = meetingAliases.get(id) ?? id;
      const labels = english.has(shownId) ? { en: english.get(shownId)!, th: thai.get(shownId)! } : undefined;
      const fallback = placeName(layout, x - out[0] * 0.8, z - out[1] * 0.8, houses.filter((part) => part.building === house.building).map(rectOf));
      return [{ x, z, out, widthM: door.width, topY: house.topY, wallThicknessM: wall.thickness, ...(labels ? { labels } : {}), get label() { return labels?.[personSettings.shown().language] ?? fallback; }, open: door.kind === "opening" }];
    }
    return [];
  });
}
