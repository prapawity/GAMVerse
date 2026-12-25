import type { HouseCorner, HouseEntrance } from "../designTypes.js";
import type { FloorLook } from "../mapPen.js";
import type { RoomPen } from "../roomPen.js";
import { lay, tableWithSeats, type OnTable } from "../scenes.js";
import { tableSeats } from "./aisleScenes.js";
import type { Portrait } from "./portrait.js";

/** From the wall to the mat, and to the gate: at the lane it hides neither the door nor the people behind the wall. The gate keeps this much away from the end of the way. */
const MAT_Z_M = 0.5, GATE_Z_M = 2.05, GATE_END_M = 0.45;
/** The middle of the team's table, and of the carpet under it. */
const TABLE_X_M = 2.6, SMALL_CORNER_Z_M = 3.22, CARPET_M = { width: 4.3, depth: 3.2 } as const;
/** A team of up to three has a round table beside the landmark, because people walk through south of it. */
const SMALL_TEAM = 3, SMALL_TABLE = { x: 3.3, z: 2.85, carpet: 2.6, side: 0.38 } as const;

/** In a small corner the coffee machine stands on the shelf with the folders. */
export const COFFEE: readonly string[] = ["gv-coffee-machine-coral", "gv-drink-mug-cream"];

/** Other finishes for the same things: `honey: "birch"` turns every honey-coloured thing into birch. A whole name replaces only that thing. The second look of a house shows its people in other colours. */
export type Swaps = Readonly<Record<string, string>>;
export function repaint<T>(things: T, swaps: Swaps): T {
  if (typeof things === "string") { if (Object.hasOwn(swaps, things)) return swaps[things] as T; const cut = things.lastIndexOf("-"), finish = things.slice(cut + 1); return (Object.hasOwn(swaps, finish) ? `${things.slice(0, cut + 1)}${swaps[finish]}` : things) as T; }
  if (Array.isArray(things)) return things.map((thing: unknown) => repaint(thing, swaps)) as T;
  return things && typeof things === "object" ? (Object.fromEntries(Object.entries(things).map(([key, value]) => [key, repaint(value, swaps)])) as T) : things;
}
/** The people of a house in other colours; their chairs may take other ones than their things. */
export const inColours = (row: readonly Portrait[], swaps: Swaps, seats: Swaps = swaps): Portrait[] => row.map((portrait) => ({ ...repaint(portrait, swaps), chair: repaint(portrait.chair, seats) }));

/** The gate of a house at the lane, with lamps of its own, and a plain mat before the door. */
export function laneGate(pen: RoomPen, { doorZ }: HouseEntrance, gate: string, mat: string): void {
  pen.put(`gv-doormat-plain-${mat}`, pen.width / 2, doorZ + MAT_Z_M);
  pen.put(`gv-gate-${gate}`, pen.width / 2, Math.min(GATE_Z_M, pen.depth - GATE_END_M));
}

/** The team's table on its carpet. `z` is its middle in a deep corner; in a small one it stands farther north, so that all chairs belong to the meeting. The first of the `things` lies in the middle, it is what the team works on; a round table has space for the next two only. */
export type TeamTable = { wood: string; chairs: readonly string[]; carpet: FloorLook; round?: boolean; z: number; things: readonly OnTable[] };
export function teamTable(pen: RoomPen, { deep }: HouseCorner, people: number, { wood, chairs, carpet, round = false, z: deepZ, things }: TeamTable): void {
  if (people <= SMALL_TEAM) {
    const { x, z, carpet: size, side } = SMALL_TABLE;
    pen.rug(carpet, x, z, size, size, { shape: "round" });
    lay(pen, tableWithSeats(pen, `gv-table-meeting-round-${wood}`, x, z, chairs, [0, people > 2 ? 1 : 0, 1, 1]), things.slice(1, 3).map(([asset], i) => [asset, i ? side : -side, 0] as const));
    return;
  }
  const z = deep ? deepZ : SMALL_CORNER_Z_M;
  pen.rug(carpet, TABLE_X_M, z, CARPET_M.width, CARPET_M.depth, round ? { shape: "round" } : {});
  lay(pen, tableWithSeats(pen, `gv-table-meeting-6-${wood}`, TABLE_X_M, z, chairs, tableSeats(people, deep)), things);
}
