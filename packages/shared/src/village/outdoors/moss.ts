import type { FloorLook } from "../mapPen.js";
import { inRows } from "../floorRows.js";
import type { SeededPick } from "../seededPick.js";
import type { FreeGround } from "./freeGround.js";

export const MOSS: FloorLook = ["soil", "#4d7a34"];
/** Moss lies in soft patches where the wood is thick. A patch is wider than deep, stays this far away from everything that is used, and leaves the edge of the map alone: the wood does not end there, only the map. */
const PATCH_M = { least: 5, most: 17, flat: 0.62, keep: 1.2, border: 0.6 } as const;

/** Dark ground under the thick parts of the wood, one patch for about `everyM` metres in both directions. */
export function layMoss({ map, width, depth }: FreeGround, pick: SeededPick, away: (x: number, z: number) => number, everyM: number): void {
  let count = 0;
  for (let z = -depth / 2 + everyM / 3, row = 0; z < depth / 2; z += everyM * PATCH_M.flat, row += 1) for (let x = -width / 2 + (row % 2 ? 0.75 : 0.25) * everyM; x < width / 2; x += everyM) {
    const px = x + pick.between(-1, 1) * everyM * 0.2, pz = z + pick.between(-1, 1) * everyM * 0.15;
    if (Math.abs(px) > width / 2 - 1 || Math.abs(pz) > depth / 2 - 1) continue;
    const free = away(px, pz) - PATCH_M.keep, inside = 2 * Math.min(width / 2 - Math.abs(px), (depth / 2 - Math.abs(pz)) / PATCH_M.flat) - PATCH_M.border, wide = Math.min(PATCH_M.most, everyM * 1.35, inside, 2 * free * pick.between(1, 1.25));
    if (wide < PATCH_M.least) continue;
    count += 1; map.floor(`moss-${count}`, inRows({ x: px, z: pz, width: wide, depth: wide * PATCH_M.flat }), MOSS, { shape: "round" });
  }
}
