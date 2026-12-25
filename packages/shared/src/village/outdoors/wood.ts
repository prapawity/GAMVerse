import type { SeededPick } from "../seededPick.js";
import { mostProps } from "../villageLimits.js";
import type { VillagePlan } from "../villagePlan.js";
import type { FreeGround } from "./freeGround.js";
import { layMoss } from "./moss.js";
import { openWoodPlaces } from "./woodPlaces.js";

/** Trees that grow together. Most of the wood is a calm green; a few groves in one strong colour help people to know where they are. `old` is a tree that a grove has only once. */
type Grove = { tall: readonly [string, ...string[]]; low: readonly string[]; old?: string };
const GROVES = {
  pine: { tall: ["gv-tree-pine-deep", "gv-tree-pine-deep", "gv-tree-pine-green", "gv-tree-round-deep"], low: ["gv-rocks-small", "gv-bush-round-deep", "gv-tall-grass-green", "gv-mushrooms-brown"] },
  oak: { tall: ["gv-tree-round-green", "gv-tree-mango", "gv-tree-round-deep", "gv-tree-leaning-green", "gv-tree-willow-green", "gv-tree-mango"], low: ["gv-bush-wide-green", "gv-bush-berries-red", "gv-rocks-small"], old: "gv-tree-oak-green" },
  birch: { tall: ["gv-tree-birch-spring", "gv-tree-birch-green", "gv-tree-round-spring", "gv-tree-leaning-green", "gv-tree-round-green"], low: ["gv-bush-round-spring", "gv-flowers-daisies-white", "gv-bush-berries-blue", "gv-flowers-meadow"] },
  maple: { tall: ["gv-tree-maple-red", "gv-tree-maple-orange", "gv-tree-round-green", "gv-tree-round-gold"], low: ["gv-bush-round-gold", "gv-bush-berries-red"], old: "gv-tree-oak-orange" },
  blossom: { tall: ["gv-tree-cherry-pink", "gv-tree-cherry-white", "gv-tree-round-spring", "gv-tree-cherry-pink"], low: ["gv-bush-flowers-pink", "gv-flowers-daisies-pink", "gv-bush-round-spring"] },
  south: { tall: ["gv-tree-bamboo", "gv-tree-palm-green", "gv-tree-banana", "gv-tree-round-deep", "gv-tree-mango"], low: ["gv-bush-hibiscus-red", "gv-bush-wide-deep", "gv-rocks-small"] },
} as const satisfies Record<string, Grove>;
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

/** 1 for a wood as thick as it should be, more for wider steps when the map could not hold so many trees. */
function stretchFor(ground: FreeGround, most: number, away: (x: number, z: number) => number): number {
  const { width, depth, map } = ground;
  let spots = 0;
  for (let z = -depth / 2 + STEP_Z_M / 2; z < depth / 2; z += STEP_Z_M) for (let x = -width / 2 + STEP_X_M / 2; x < width / 2; x += STEP_X_M) if (away(x, z) > BUSHES_FROM_M) spots += 1;
  return Math.max(1, Math.sqrt(spots / Math.max(1, most - map.props.length)));
}

/** Fills all ground that nobody uses with wood, and leaves small places open in it. */
export function plantWood(ground: FreeGround, pick: SeededPick, plan: VillagePlan): void {
  const { width, depth } = ground, columns = Math.ceil(width / GROVE_M) + 2, groves = Array.from({ length: columns * (Math.ceil(depth / GROVE_M) + 2) }, () => pick.chance(RARE_SHARE) ? pick.from(RARE) : pick.from(COMMON)), withOld = new Set<number>();
  const free = ground.distances();
  layMoss(ground, pick, free, plan.detail.mossEveryM);
  openWoodPlaces(ground, plan, pick, free);
  const away = ground.distances(), most = mostProps(!plan.detail.planted), stretch = stretchFor(ground, most, away), stepX = STEP_X_M * stretch, stepZ = STEP_Z_M * stretch;
  const clusters: { x: number; z: number }[] = [];
  const groveNumber = (x: number, z: number) => Math.floor((z + depth / 2) / GROVE_M + Math.sin(x / 9) * 0.3 + 0.5) * columns + Math.floor((x + width / 2) / GROVE_M + Math.sin(z / 8) * 0.3 + 0.5);
  for (let z = -depth / 2 + 0.9, row = 0; z < depth / 2 - 0.4; z += stepZ, row += 1) for (let x = -width / 2 + 0.9 + (row % 2) * stepX / 2; x < width / 2 - 0.7; x += stepX) {
    const px = Math.max(INSIDE_M - width / 2, Math.min(width / 2 - INSIDE_M, x + pick.between(-JITTER_M, JITTER_M))), pz = Math.min(depth / 2 - INSIDE_M, z + pick.between(-JITTER_M, JITTER_M)), deep = away(px, pz) + pick.between(-UNEVEN_M, UNEVEN_M) * 0.6, number = groveNumber(px, pz), grove: Grove = groves[number]!;
    if (deep < BUSHES_FROM_M || pick.chance(MISSING)) continue;
    if (grove.old && deep > THICK_FROM_M && !withOld.has(number) && ground.put(grove.old, px, pz, 0, TREE)) { withOld.add(number); continue; }
    // Where a big tree finds no room, a slender one may.
    if (deep > TREES_FROM_M && (ground.put(pick.from(grove.tall), px, pz, 0, TREE) || (deep > THICK_FROM_M && ground.put("gv-tree-round-deep", x, Math.min(depth / 2 - 0.5, z), 0, TREE)))) continue;
    if (deep > TREES_FROM_M) { if (pick.chance(0.7)) ground.put(pick.from(grove.low), px, pz, 0, { crown: 0.9 }); }
    else if (pick.chance(CLUSTER_M.chance) && clusters.every((other) => Math.hypot(other.x - px, other.z - pz) > CLUSTER_M.apart) && plantCluster(ground, pick, px, pz)) clusters.push({ x: px, z: pz });
  }
}
