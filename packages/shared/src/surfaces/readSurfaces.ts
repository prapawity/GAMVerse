import type { RoomLayoutFloor, RoomLayoutGround, RoomLayoutWall } from "../roomLayout.js";
import { isRoomWallFinish } from "../wallFinish.js";
import { isFloorLook } from "./floorLooks.js";

export const MAX_MAP_FLOORS = 600;
const MIN_FLOOR_M = 0.25;

const colourOf = (value: unknown) => (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? { color: value } : {});
const recordOf = (value: unknown) => (typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null);

/** Reads the ground of a stored map. Anything malformed is dropped, as everywhere in readRoomLayout. */
export function readGround(value: unknown): RoomLayoutGround | undefined {
  const ground = recordOf(value);
  return ground && isFloorLook(ground.look) ? { look: ground.look, ...colourOf(ground.color) } : undefined;
}

export function readFloors(value: unknown): RoomLayoutFloor[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): RoomLayoutFloor[] => {
    const floor = recordOf(item);
    if (!floor || typeof floor.id !== "string" || !isFloorLook(floor.look) || ![floor.x, floor.z, floor.width, floor.depth].every(Number.isFinite)) return [];
    const width = Number(floor.width), depth = Number(floor.depth);
    if (width < MIN_FLOOR_M || depth < MIN_FLOOR_M) return [];
    return [{ id: floor.id, x: Number(floor.x), z: Number(floor.z), width, depth, look: floor.look, ...colourOf(floor.color), ...(floor.shape === "round" ? { shape: "round" as const } : {}) }];
  }).slice(0, MAX_MAP_FLOORS);
}

export function readWallBack(value: unknown): Pick<RoomLayoutWall, "back"> {
  const back = recordOf(value);
  return back && isRoomWallFinish(back.finish) ? { back: { finish: back.finish, ...colourOf(back.color) } } : {};
}
