import type { SeededPick } from "../seededPick.js";
import { lineAt } from "../softLine.js";
import type { VillageLane, VillagePlan } from "../villageFrame.js";
import { FreeGround, OPEN, TAKEN, WAY } from "./freeGround.js";

/** Small signs of use on the packed earth: they lie flat, so people walk over them. A puddle is rare. */
const MARKS = ["gv-lane-pebbles", "gv-lane-leaves-green", "gv-lane-pebbles", "gv-lane-pebbles", "gv-lane-leaves-green", "gv-lane-puddle"] as const;
const MARK_M = { width: 1.9, depth: 1.1 } as const, MARKS_EVERY_M = { least: 5, most: 9 } as const, ASIDE_M = 0.45;
/** Grass grows into the edges of a lane, now on one side and now on the other. */
const TUFTS = ["gv-lane-grass-green", "gv-lane-grass-spring", "gv-lane-grass-green"] as const, TUFT_M = { width: 1.4, depth: 0.4 } as const, TUFTS_EVERY_M = { least: 2.5, most: 6 } as const;

function markLane({ map, share }: { map: FreeGround["map"]; share: (x: number, z: number, size: { width: number; depth: number }, uses: number) => number }, pick: SeededPick, { line, width }: VillageLane, start: number): void {
  const west = line[0]!.x + 1.5, east = line.at(-1)!.x - 1.5;
  for (let x = west + pick.between(0, 3), i = start; x < east; x += pick.between(MARKS_EVERY_M.least, MARKS_EVERY_M.most), i += 1) { const z = lineAt(line, x) + pick.between(-ASIDE_M, ASIDE_M); if (share(x, z, MARK_M, TAKEN | OPEN) === 0) map.prop(MARKS[i % MARKS.length]!, x, z); }
  for (let x = west, side = 1; x < east; x += pick.between(TUFTS_EVERY_M.least, TUFTS_EVERY_M.most), side = pick.chance(0.7) ? -side : side) {
    const z = lineAt(line, x) + (side * width) / 2;
    // Beside another way the lane has no edge.
    if (share(x, z, TUFT_M, TAKEN | OPEN) === 0 && share(x, z + side * 0.5, TUFT_M, WAY) === 0) map.prop(pick.from(TUFTS), x, z - side * 0.05);
  }
}
/** The lanes and the walk along the river; the main street is swept clean. */
export function dressLanes(ground: FreeGround, { lanes, detail }: VillagePlan, pick: SeededPick): void {
  if (!detail.planted) return;
  const share = (x: number, z: number, size: { width: number; depth: number }, uses: number) => ground.share({ x, z, ...size }, uses);
  lanes.filter(({ kind }) => kind !== "street").forEach((lane, i) => markLane({ map: ground.map, share }, pick, lane, i * 2));
}
