import {
  createPropPlacementIndex, propPlacementIssue, roomZoneEntranceIssues, ROOM_DOOR_FRAME_ASSETS, ROOM_PROP_CATALOG,
  type RoomLayout, type RoomLayoutDoor, type RoomLayoutWall, type RoomLayoutZone, type RoomLayoutZoneKind, type RoomWallFinish,
} from "@gammyverse/shared";
import { propName } from "./mapMerge";

export type Side = "north" | "east" | "south" | "west";
export const SIDES: readonly Side[] = ["north", "east", "south", "west"];
const WALL_HEIGHT_M = 2.4, WALL_THICKNESS_M = 0.18, MIN_WALL_THICKNESS_M = 0.12;
export const DOOR_WIDTH_M = 1.2, DOUBLE_DOOR_WIDTH_M = 2.4;
const DOOR_STEP_M = 0.5;
const NAME_LENGTH = 32;
const COLORS: Record<RoomLayoutZoneKind, string> = { meeting: "#8ecae6", restroom: "#70c1b3", place: "#8fbf6a", private: "#ffb703" };

/** What the person chose in the form for a new room. */
export type RoomPlan = {
  area: { x: number; z: number; width: number; depth: number }; name: string; kind: RoomLayoutZoneKind; enclosed: boolean;
  entrance: { side: Side; kind: "door" | "opening"; leaves: 1 | 2; count: number; offsets: readonly number[]; framed: boolean };
  wall: { asset: string } | { color: string; finish: RoomWallFinish };
};

const isHorizontal = (side: Side) => side === "north" || side === "south";
export const wallLength = (plan: Pick<RoomPlan, "area">, side: Side) => (isHorizontal(side) ? plan.area.width : plan.area.depth);
export const doorWidth = (plan: Pick<RoomPlan, "area" | "entrance">, side = plan.entrance.side) => Math.min(plan.entrance.leaves === 2 ? DOUBLE_DOOR_WIDTH_M : DOOR_WIDTH_M, wallLength(plan, side));

export function buildRoom(layout: RoomLayout, plan: RoomPlan, id: string): RoomLayout {
  const { x, z, width, depth } = plan.area, { entrance } = plan;
  const name = plan.kind === "private" ? "Available desk" : plan.kind === "restroom" ? "Restroom" : plan.name.trim() || (plan.kind === "place" ? "Place" : "Meeting zone");
  const zone: RoomLayoutZone = { id, name: name.slice(0, NAME_LENGTH), kind: plan.kind, x, z, width, depth, color: COLORS[plan.kind] };
  if (!plan.enclosed) return { ...layout, zones: [...layout.zones, zone] };
  const model = "asset" in plan.wall ? ROOM_PROP_CATALOG.find((item) => item.asset === (plan.wall as { asset: string }).asset) : undefined;
  const thickness = model?.wallAxis === "x" ? Math.max(MIN_WALL_THICKNESS_M, model.depth * WALL_HEIGHT_M / model.height) : WALL_THICKNESS_M;
  // The outer face of each wall lies on the drawn edge, so rooms can meet the edge of the map without standing outside it.
  const inset = thickness / 2;
  const walls = SIDES.map((side): RoomLayoutWall => ({
    id: `${id}-${side}`, axis: isHorizontal(side) ? "horizontal" : "vertical",
    x: side === "east" ? x + width / 2 - inset : side === "west" ? x - width / 2 + inset : x,
    z: side === "south" ? z + depth / 2 - inset : side === "north" ? z - depth / 2 + inset : z,
    length: wallLength(plan, side), thickness, height: WALL_HEIGHT_M, ...plan.wall,
  }));
  const opening = doorWidth(plan), furthest = Math.max(0, wallLength(plan, entrance.side) / 2 - opening / 2);
  const doors = Array.from({ length: entrance.count }, (_, index): RoomLayoutDoor => ({
    id: `${id}-entrance-${index + 1}`, wallId: `${id}-${entrance.side}`, offset: Math.max(-furthest, Math.min(furthest, entrance.offsets[index] ?? 0)),
    width: opening, kind: entrance.kind, leaves: entrance.kind === "door" ? entrance.leaves : 1,
    ...(entrance.kind === "door" && entrance.framed && ROOM_DOOR_FRAME_ASSETS[0] ? { asset: ROOM_DOOR_FRAME_ASSETS[0] } : {}),
  }));
  return { ...layout, zones: [...layout.zones, zone], walls: [...layout.walls, ...walls], doors: [...layout.doors, ...doors] };
}

export const insideMap = ({ area }: Pick<RoomPlan, "area">, map: { width: number; depth: number }) =>
  Math.abs(area.x) + area.width / 2 <= map.width / 2 && Math.abs(area.z) + area.depth / 2 <= map.depth / 2;

/** Furniture further away than this from a new room cannot be in its walls or doors. Metres. */
const NEAR_ROOM_M = 8;
type InTheWay = { door: string[]; wall: string[] };

/**
 * The furniture that a new room would build its door or its walls on, by the same rules as for placing furniture.
 * Furniture that simply stands inside is fine, and so is what already stood in a wall before.
 */
export function furnitureInTheWay(before: RoomLayout, after: RoomLayout, id: string): InTheWay {
  const room = after.zones.find((zone) => zone.id === id), found: InTheWay = { door: [], wall: [] };
  if (!room || !after.walls.some((wall) => wall.id.startsWith(`${id}-`))) return found;
  const now = createPropPlacementIndex(after), old = createPropPlacementIndex(before);
  for (const prop of after.props) {
    if (Math.abs(prop.x - room.x) > room.width / 2 + NEAR_ROOM_M || Math.abs(prop.z - room.z) > room.depth / 2 + NEAR_ROOM_M) continue;
    const issue = propPlacementIssue(prop, after, now);
    if (!issue || issue === "overlap" || propPlacementIssue(prop, before, old) === issue) continue;
    found[issue === "door" ? "door" : "wall"].push(propName(prop));
  }
  return found;
}

/** The place nearest to the chosen one where a single door is free: first along the same wall, then on the other sides. */
export function freeDoorPlace(layout: RoomLayout, plan: RoomPlan): { side: Side; offset: number } | null {
  const { side } = plan.entrance, wanted = plan.entrance.offsets[0] ?? 0;
  const places = [side, ...SIDES.filter((other) => other !== side)].flatMap((other) => {
    const furthest = Math.max(0, wallLength(plan, other) / 2 - doorWidth(plan, other) / 2), start = other === side ? wanted : 0;
    const offsets = Array.from({ length: Math.floor(furthest * 2 / DOOR_STEP_M) + 1 }, (_, index) => -furthest + index * DOOR_STEP_M);
    return offsets.sort((a, b) => Math.abs(a - start) - Math.abs(b - start)).map((offset) => ({ side: other, offset }));
  });
  return places.find(({ side: other, offset }) => {
    const tried = buildRoom(layout, { ...plan, entrance: { ...plan.entrance, side: other, count: 1, offsets: [offset] } }, "tried");
    return furnitureInTheWay(layout, tried, "tried").door.length === 0 && roomZoneEntranceIssues(tried, new Set(["tried"])).length === 0;
  }) ?? null;
}

/** Moves the doors of a room to the first side where people can get in. Null when no side is free. */
export function moveDoorsToClearSide(layout: RoomLayout, zoneId: string): RoomLayout | null {
  const own = new Set(layout.doors.filter((door) => door.id.startsWith(`${zoneId}-entrance-`)).map((door) => door.id));
  if (own.size === 0) return null;
  for (const side of SIDES) {
    const wall = layout.walls.find((item) => item.id === `${zoneId}-${side}`);
    if (!wall) continue;
    const moved = { ...layout, doors: layout.doors.map((door) => {
      if (!own.has(door.id)) return door;
      const furthest = Math.max(0, wall.length / 2 - door.width / 2);
      return { ...door, wallId: wall.id, offset: Math.max(-furthest, Math.min(furthest, door.offset)) };
    }) };
    if (!roomZoneEntranceIssues(moved, new Set([zoneId])).length) return moved;
  }
  return null;
}

/** Takes a room away with the walls and doors that were drawn for it. */
export function removeRoom(layout: RoomLayout, zoneId: string): RoomLayout {
  const own = (id: string) => id.startsWith(`${zoneId}-`);
  return { ...layout, zones: layout.zones.filter((zone) => zone.id !== zoneId), walls: layout.walls.filter((wall) => !own(wall.id)), doors: layout.doors.filter((door) => !own(door.id) && !own(door.wallId)) };
}


export const ROOM_DRAFT_WORDS = {
  door: (names: string) => `${names} would stand in the door.`,
  wall: (names: string) => `${names} would stand in the wall of this room. Move it first, or draw the room a little further away.`,
  moveDoor: "Move the door",
} as const;
