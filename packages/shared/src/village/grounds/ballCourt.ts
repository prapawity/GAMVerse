import type { FloorLook } from "../mapPen.js";
import { Land } from "./land.js";

const GROUND: FloorLook = ["concrete", "#c9653f"], CHALK: FloorLook = ["concrete", "#f3e6cf"];
/** Width of the court, and the chalk line around it. */
export const COURT_M = 6.6;
const LINE_M = 0.14, CIRCLE_M = 2.4;
/** The hoops stand on the end lines; the painted half in front of each is this deep. */
const HOOP_IN_M = 0.75, END_M = 3.63;
/** Below this length of the open middle there is only the line across it. */
const CIRCLE_FROM_M = 2.8;

/** A whole basketball court from `north` to `south`: a hoop and its painted half at both ends, and a game that just stopped. */
export function court(land: Land, x: number, north: number, south: number): void {
  const { pen } = land, middle = (north + south) / 2, long = south - north, open = long - 2 * (END_M + LINE_M);
  pen.rug(CHALK, x, middle, COURT_M, long); pen.rug(GROUND, x, middle, COURT_M - 2 * LINE_M, long - 2 * LINE_M);
  if (open > CIRCLE_FROM_M) { land.round(CHALK, x, middle, CIRCLE_M); land.round(GROUND, x, middle, CIRCLE_M - 2 * LINE_M); }
  pen.rug(CHALK, x, middle, COURT_M, LINE_M);
  pen.put("gv-court-end", x, north + LINE_M + END_M / 2); pen.put("gv-court-end", x, south - LINE_M - END_M / 2, 2);
  pen.put("gv-hoop-stand-navy", x, north + HOOP_IN_M); pen.put("gv-hoop-stand-coral", x, south - HOOP_IN_M, 2);
  pen.put("gv-sport-ball-basket", x + 1.2, north + long * 0.36); pen.put("gv-sport-ball-basket", x - COURT_M / 2 + 0.7, south - long * 0.2);
}
