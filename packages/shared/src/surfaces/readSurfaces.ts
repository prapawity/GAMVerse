import { MAP_LIMITS } from "../mapLimits.js";
import type { FloorStepsSide, RoomLayoutFloor, RoomLayoutGround, RoomLayoutWall } from "../roomLayout.js";
import { isRoomWallFinish } from "../wallFinish.js";
import { isFloorLook } from "./floorLooks.js";

const MIN_FLOOR_M = 0.25;
/** Higher than this a ground would hide people behind it. */
export const MAX_FLOOR_RISE_M = 2;
const STEP_SIDES: ReadonlySet<unknown> = new Set<FloorStepsSide>(["north", "south", "east", "west"]);

const colourOf = (value: unknown) => (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? { color: value } : {});
const recordOf = (value: unknown) => (typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null);

/** Reads the ground of a stored map. Anything malformed is dropped, as everywhere in readRoomLayout. */
export function readGround(value: unknown): RoomLayoutGround | undefined {
  const ground = recordOf(value);
  return ground && isFloorLook(ground.look) ? { look: ground.look, ...colourOf(ground.color) } : undefined;
}

const heightOf = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(MAX_FLOOR_RISE_M, value)) : undefined);
function readRise(floor: Record<string, unknown>): Pick<RoomLayoutFloor, "rise" | "steps" | "from"> {
  const rise = heightOf(floor.rise), from = heightOf(floor.from);
  if (rise === undefined) return {};
  return { rise, ...(STEP_SIDES.has(floor.steps) ? { steps: floor.steps as FloorStepsSide, ...(from ? { from } : {}) } : {}) };
}

export function readFloors(value: unknown): RoomLayoutFloor[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): RoomLayoutFloor[] => {
    const floor = recordOf(item);
    if (!floor || typeof floor.id !== "string" || !isFloorLook(floor.look) || ![floor.x, floor.z, floor.width, floor.depth].every(Number.isFinite)) return [];
    const width = Number(floor.width), depth = Number(floor.depth);
    if (width < MIN_FLOOR_M || depth < MIN_FLOOR_M) return [];
    return [{ id: floor.id, x: Number(floor.x), z: Number(floor.z), width, depth, look: floor.look, ...colourOf(floor.color), ...(floor.shape === "round" ? { shape: "round" as const } : {}), ...readRise(floor) }];
  }).slice(0, MAP_LIMITS.floors);
}

export function readWallBack(value: unknown): Pick<RoomLayoutWall, "back"> {
  const back = recordOf(value);
  return back && isRoomWallFinish(back.finish) ? { back: { finish: back.finish, ...colourOf(back.color) } } : {};
}
