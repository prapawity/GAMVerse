import type { SeededPick } from "../seededPick.js";
import type { VillagePlan } from "../villagePlan.js";
import type { FreeGround } from "./freeGround.js";
import { GROVES, type Grove } from "./groveSorts.js";
import { plantGroves } from "./groves.js";
import { layMoss } from "./moss.js";
import { openWoodPlaces } from "./woodPlaces.js";

const COMMON: readonly Grove[] = [GROVES.oak, GROVES.pine, GROVES.birch, GROVES.oak, GROVES.pine], RARE: readonly Grove[] = [GROVES.maple, GROVES.blossom, GROVES.south];
const GROVE_M = 17, RARE_SHARE = 0.15;
/** Trees keep no rows: they step aside by up to JITTER_M, and here and there one is missing. */
const STEP_X_M = 2.15, STEP_Z_M = 1.95, JITTER_M = 0.9, INSIDE_M = 0.9, MISSING = 0.12;
/** From the village into the wood: open grass, then bushes, then trees. */
const BUSHES_FROM_M = 0.9, TREES_FROM_M = 2.1, THICK_FROM_M = 4, UNEVEN_M = 1.1;
const TREE = { crown: 0.5 } as const;

/** What grows at the edge of the wood grows in groups: a bush with flowers and a stone around it. So many metres lie between two of them. */
const CLUSTER: readonly (readonly [sort: "bush" | "flower" | "stone", dx: number, dz: number])[] = [["bush", 0, 0], ["flower", 1.35, 0.25], ["flower", -1.25, 0.35], ["stone", 0.7, 0.95], ["flower", -0.5, 1.05]];
const CLUSTER_M = { apart: 7.5, least: 3, chance: 0.4 } as const, BUSHES = ["gv-bush-round-spring", "gv-bush-wide-green", "gv-bush-hydrangea-blue", "gv-bush-berries-red", "gv-bush-flowers-pink", "gv-bush-round-deep"] as const, FLOWERS = ["gv-flowers-daisies-white", "gv-flowers-lavender", "gv-flowers-meadow", "gv-flowers-daisies-yellow", "gv-flowers-daisies-pink"] as const;
function plantCluster(ground: FreeGround, pick: SeededPick, x: number, z: number): boolean {
  const flower = pick.from(FLOWERS), spots = CLUSTER.map(([sort, dx, dz]) => [sort === "bush" ? pick.from(BUSHES) : sort === "stone" ? "gv-rocks-small" : flower, x + dx, z + dz] as const).filter(([asset, px, pz]) => ground.fits(asset, px, pz));
  if (spots.length < CLUSTER_M.least) return false;
  for (const [asset, px, pz] of spots) ground.put(asset, px, pz);
  return true;
}

/** Fills all ground that nobody uses with wood, and leaves small places open in it. */
export function plantWood(ground: FreeGround, pick: SeededPick, plan: VillagePlan): void {
  const { width, depth } = ground, columns = Math.ceil(width / GROVE_M) + 2, groves = Array.from({ length: columns * (Math.ceil(depth / GROVE_M) + 2) }, () => pick.chance(RARE_SHARE) ? pick.from(RARE) : pick.from(COMMON)), withOld = new Set<number>();
  const free = ground.distances();
  // The map of a large company cannot hold a whole wood, so it has groves in open meadows.
  if (plan.detail.grovesApartM !== null) { openWoodPlaces(ground, plan, pick, free); plantGroves(ground, plan, pick, plan.detail.grovesApartM); return; }
  layMoss(ground, pick, free, plan.detail.mossEveryM);
  openWoodPlaces(ground, plan, pick, free);
  const away = ground.distances();
  const clusters: { x: number; z: number }[] = [];
  const groveNumber = (x: number, z: number) => Math.floor((z + depth / 2) / GROVE_M + Math.sin(x / 9) * 0.3 + 0.5) * columns + Math.floor((x + width / 2) / GROVE_M + Math.sin(z / 8) * 0.3 + 0.5);
  for (let z = -depth / 2 + 0.9, row = 0; z < depth / 2 - 0.4; z += STEP_Z_M, row += 1) for (let x = -width / 2 + 0.9 + (row % 2) * STEP_X_M / 2; x < width / 2 - 0.7; x += STEP_X_M) {
    const px = Math.max(INSIDE_M - width / 2, Math.min(width / 2 - INSIDE_M, x + pick.between(-JITTER_M, JITTER_M))), pz = Math.min(depth / 2 - INSIDE_M, z + pick.between(-JITTER_M, JITTER_M)), deep = away(px, pz) + pick.between(-UNEVEN_M, UNEVEN_M) * 0.6, number = groveNumber(px, pz), grove: Grove = groves[number]!;
    if (deep < BUSHES_FROM_M || pick.chance(MISSING)) continue;
    if (grove.old && deep > THICK_FROM_M && !withOld.has(number) && ground.put(grove.old, px, pz, 0, TREE)) { withOld.add(number); continue; }
    // Where a big tree finds no room, a slender one may.
    if (deep > TREES_FROM_M && (ground.put(pick.from(grove.tall), px, pz, 0, TREE) || (deep > THICK_FROM_M && ground.put("gv-tree-round-deep", x, Math.min(depth / 2 - 0.5, z), 0, TREE)))) continue;
    if (deep > TREES_FROM_M) { if (pick.chance(0.7)) ground.put(pick.from(grove.low), px, pz, 0, { crown: 0.9 }); }
    else if (pick.chance(CLUSTER_M.chance) && clusters.every((other) => Math.hypot(other.x - px, other.z - pz) > CLUSTER_M.apart) && plantCluster(ground, pick, px, pz)) clusters.push({ x: px, z: pz });
  }
}
