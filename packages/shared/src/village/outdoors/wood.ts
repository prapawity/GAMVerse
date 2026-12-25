import { MAP_LIMITS } from "../../mapLimits.js";
import type { SeededPick } from "../seededPick.js";
import type { FreeGround } from "./freeGround.js";

/** Trees that grow together. Most of the wood is a calm green; a few groves in one strong colour help people to know where they are. */
type Grove = { tall: readonly [string, ...string[]]; low: readonly string[] };
const GROVES = {
  pine: { tall: ["gv-tree-pine-deep", "gv-tree-pine-deep", "gv-tree-pine-green", "gv-tree-round-deep"], low: ["gv-rocks-mossy", "gv-mushrooms", "gv-bush-round-deep", "gv-fallen-log"] },
  oak: { tall: ["gv-tree-round-green", "gv-tree-mango", "gv-tree-round-deep", "gv-tree-leaning-green", "gv-tree-willow-green", "gv-tree-mango", "gv-tree-oak-green"], low: ["gv-bush-wide-green", "gv-mushrooms", "gv-bush-berries-red", "gv-rocks-small"] },
  birch: { tall: ["gv-tree-birch-spring", "gv-tree-birch-green", "gv-tree-round-spring", "gv-tree-leaning-green", "gv-tree-round-green"], low: ["gv-bush-round-spring", "gv-flowers-daisies-white", "gv-bush-berries-blue", "gv-flowers-meadow"] },
  maple: { tall: ["gv-tree-maple-red", "gv-tree-maple-orange", "gv-tree-round-green", "gv-tree-round-gold", "gv-tree-oak-orange"], low: ["gv-bush-round-gold", "gv-mushrooms", "gv-bush-berries-red"] },
  blossom: { tall: ["gv-tree-cherry-pink", "gv-tree-cherry-white", "gv-tree-round-spring", "gv-tree-cherry-pink"], low: ["gv-bush-flowers-pink", "gv-flowers-daisies-pink", "gv-bush-round-spring"] },
  south: { tall: ["gv-tree-bamboo", "gv-tree-palm-green", "gv-tree-banana", "gv-tree-round-deep", "gv-tree-mango"], low: ["gv-bush-hibiscus-red", "gv-bush-wide-deep", "gv-rocks-mossy"] },
} as const satisfies Record<string, Grove>;
const COMMON: readonly Grove[] = [GROVES.oak, GROVES.pine, GROVES.birch, GROVES.oak, GROVES.pine], RARE: readonly Grove[] = [GROVES.maple, GROVES.blossom, GROVES.south];
const GROVE_M = 17, RARE_SHARE = 0.15;
const STEP_X_M = 2.15, STEP_Z_M = 1.95, JITTER_M = 0.55;
/** From the village into the wood: open grass, then bushes, then trees. */
const BUSHES_FROM_M = 0.9, TREES_FROM_M = 2.1, THICK_FROM_M = 4, UNEVEN_M = 1.1;
const TREE = { crown: 0.5 } as const;
/** Objects that a map may still hold after the wood, for what people add to their office later. */
const LEFT_FOR_PEOPLE = 600;

/** 1 for a wood as thick as it should be, more for wider steps when the map could not hold so many trees. */
function stretchFor(ground: FreeGround, away: (x: number, z: number) => number): number {
  const { width, depth, map } = ground, room = Math.max(1, MAP_LIMITS.props - LEFT_FOR_PEOPLE - map.props.length);
  let spots = 0;
  for (let z = -depth / 2 + STEP_Z_M / 2; z < depth / 2; z += STEP_Z_M) for (let x = -width / 2 + STEP_X_M / 2; x < width / 2; x += STEP_X_M) if (away(x, z) > BUSHES_FROM_M) spots += 1;
  return Math.max(1, Math.sqrt(spots / room));
}

/** Fills all ground that nobody uses with wood. */
export function plantWood(ground: FreeGround, pick: SeededPick): void {
  const { width, depth } = ground, away = ground.distances(), columns = Math.ceil(width / GROVE_M) + 2, groves = Array.from({ length: columns * (Math.ceil(depth / GROVE_M) + 2) }, () => pick.chance(RARE_SHARE) ? pick.from(RARE) : pick.from(COMMON));
  const stretch = stretchFor(ground, away), stepX = STEP_X_M * stretch, stepZ = STEP_Z_M * stretch;
  const groveAt = (x: number, z: number) => groves[Math.floor((z + depth / 2) / GROVE_M + Math.sin(x / 9) * 0.3 + 0.5) * columns + Math.floor((x + width / 2) / GROVE_M + Math.sin(z / 8) * 0.3 + 0.5)]!;
  for (let z = -depth / 2 + 0.9, row = 0; z < depth / 2 - 0.4; z += stepZ, row += 1) for (let x = -width / 2 + 0.9 + (row % 2) * stepX / 2; x < width / 2 - 0.7; x += stepX) {
    const px = x + pick.between(-JITTER_M, JITTER_M), pz = Math.min(depth / 2 - 0.5, z + pick.between(-JITTER_M, JITTER_M)), deep = away(px, pz) + pick.between(-UNEVEN_M, UNEVEN_M) * 0.6, grove = groveAt(px, pz);
    if (deep < BUSHES_FROM_M) continue;
    // Where a big tree finds no room, a slender one may.
    if (deep > TREES_FROM_M && (ground.put(pick.from(grove.tall), px, pz, 0, TREE) || (deep > THICK_FROM_M && (ground.put(grove.tall[0], px, pz, 0, TREE) || ground.put("gv-tree-round-deep", x, Math.min(depth / 2 - 0.5, z), 0, TREE))))) continue;
    if (pick.chance(deep > TREES_FROM_M ? 0.7 : 0.42)) ground.put(pick.from(grove.low), px, pz, 0, { crown: 0.9 });
  }
}
