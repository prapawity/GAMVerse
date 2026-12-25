import type { RoomPen } from "../roomPen.js";

export type ParasolColour = "coral" | "teal" | "mustard" | "navy";
/** The parasol stands this far behind the middle of the table, the chairs this far beside it. */
const PARASOL_BACK_M = 0.86, CHAIR_M = 0.88;
/** Ground that a parasol table with its chairs needs. */
export const PARASOL_TABLE_M = { width: 2.4, depth: 1.8 } as const;

/** A table with two real chairs. Its parasol stands behind it, so that one sees the table and who sits there. */
export function parasolTable(pen: RoomPen, x: number, z: number, colour: ParasolColour, cloth: ParasolColour | "rose" = colour): void {
  pen.put(`gv-garden-parasol-${colour}`, x, z - PARASOL_BACK_M);
  pen.put(`gv-cafe-table-cloth-${cloth}`, x, z);
  pen.put(`gv-cafe-chair-cane-${cloth}`, x - CHAIR_M, z, 1); pen.put(`gv-cafe-chair-cane-${cloth}`, x + CHAIR_M, z, 3);
}
