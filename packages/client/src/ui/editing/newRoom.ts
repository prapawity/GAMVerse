import { ROOM_WALL_MODEL_ASSETS, roomZoneEntranceIssues, type RoomLayout } from "@gammyverse/shared";
import type { Said } from "../frame/said";
import { listNames } from "./editorWords";
import { buildRoom, doorWidth, furnitureInTheWay, insideMap, wallLength, type RoomPlan } from "./roomDraft";

const TRIED = "zone-preview", TOUCH_M = 0.01;
export const PAINTED_WALL = { color: "#023047", finish: "wainscot" } as const satisfies RoomPlan["wall"];
export const MODEL_WALL: RoomPlan["wall"] = { asset: ROOM_WALL_MODEL_ASSETS[0] };

/** A room as it stands in the form right after it was drawn. */
export const planOf = (area: RoomPlan["area"]): RoomPlan => ({ area, name: "", kind: "meeting", enclosed: true, entrance: { side: "south", kind: "door", leaves: 1, count: 1, offsets: [0], framed: false }, wall: PAINTED_WALL });

/** Half of the way that a door can slide along its wall. */
export const doorReach = (plan: Pick<RoomPlan, "area" | "entrance">) => Math.max(0, wallLength(plan, plan.entrance.side) / 2 - doorWidth(plan) / 2);
/** Another number, side or width of doors: they stand evenly along the wall again. */
export function withDoors(plan: RoomPlan, change: Partial<Pick<RoomPlan["entrance"], "count" | "side" | "leaves">>): RoomPlan {
  const entrance = { ...plan.entrance, ...change }, reach = doorReach({ ...plan, entrance }), { count } = entrance;
  return { ...plan, entrance: { ...entrance, offsets: Array.from({ length: count }, (_, index) => count === 1 ? 0 : -reach + reach * 2 * index / (count - 1)) } };
}

export interface RoomProblem { readonly said: Said; /** A free place for the door may help. */ readonly door?: boolean }
/** Why this room cannot be built, everything at once. Empty: it can. */
export function roomProblems(layout: RoomLayout, plan: RoomPlan, map: { width: number; depth: number }): readonly RoomProblem[] {
  const problems: RoomProblem[] = [], { area, entrance } = plan, room = buildRoom(layout, plan, TRIED);
  if (plan.enclosed) {
    const wide = Math.min(doorWidth(plan), wallLength(plan, entrance.side)), reach = doorReach(plan);
    const places = entrance.offsets.slice(0, entrance.count).map((offset) => Math.max(-reach, Math.min(reach, offset))).sort((a, b) => a - b);
    if (wallLength(plan, entrance.side) < wide * entrance.count) problems.push({ said: ["room.wallShort"] });
    else if (places.some((place, index) => index > 0 && place - places[index - 1]! < wide - TOUCH_M)) problems.push({ said: ["room.doorsMeet"] });
  }
  if (!insideMap(plan, map)) problems.push({ said: ["room.atEdge"] });
  if (layout.zones.some((zone) => Math.abs(area.x - zone.x) < (area.width + zone.width) / 2 - TOUCH_M && Math.abs(area.z - zone.z) < (area.depth + zone.depth) / 2 - TOUCH_M)) problems.push({ said: ["room.onRoom"] });
  if (plan.enclosed && roomZoneEntranceIssues(room, new Set([TRIED])).length) problems.push({ said: ["room.noWayIn"] });
  const { door, wall } = furnitureInTheWay(layout, room, TRIED);
  if (door.length) problems.push({ said: ["editor.inDoor", { names: listNames(door) }], door: true });
  if (wall.length) problems.push({ said: ["editor.inWall", { names: listNames(wall) }] });
  return problems;
}
