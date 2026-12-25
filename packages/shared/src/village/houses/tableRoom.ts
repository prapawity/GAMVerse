import { artModelDef } from "../../artLibrary/index.js";
import type { RoomLayoutProp } from "../../roomLayout.js";
import type { Area } from "../mapPen.js";
import { between } from "../villageMeasures.js";

/** Chairs this near to the middle of the table belong to it. */
const AT_TABLE_M = 1.9;
/** From the middle of the last chair to the end of the room. Beside the table one person can stand and get to a chair; south of it the way to the desks begins. */
const BESIDE_M = 0.75, SOUTH_M = 0.25;
/** Also around a table with a single chair. */
const LEAST_HALF_WIDTH_M = 1.4;

/**
 * The voice room of a team's table: from the north wall with the screen to behind the chairs. The rest of the corner is
 * the way to the desks. People walk there without joining the meeting, also while it is locked.
 */
export function tableRoom(corner: Area, drawn: readonly RoomLayoutProp[]): Area {
  const table = drawn.find((prop) => prop.asset.startsWith("gv-table-meeting-"));
  if (!table) return corner;
  const seats = drawn.filter((prop) => artModelDef(prop.asset)?.seat !== undefined && Math.hypot(prop.x - table.x, prop.z - table.z) <= AT_TABLE_M), xs = [table.x - LEAST_HALF_WIDTH_M + BESIDE_M, table.x + LEAST_HALF_WIDTH_M - BESIDE_M, ...seats.map(({ x }) => x)], zs = [table, ...seats].map(({ z }) => z);
  const west = corner.x - corner.width / 2, north = corner.z - corner.depth / 2;
  return between(Math.max(west, Math.min(...xs) - BESIDE_M), Math.min(west + corner.width, Math.max(...xs) + BESIDE_M), north, Math.min(north + corner.depth, Math.max(...zs) + SOUTH_M));
}
