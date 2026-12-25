import type { FloorLook } from "../mapPen.js";
import type { SeededPick } from "../seededPick.js";
import { AVENUE_M, type VillagePlan } from "../villagePlan.js";
import { FreeGround, TAKEN } from "./freeGround.js";

/** What stands in the middle of a round place, on a bed with this ring of flowers. */
const MIDDLES = [
  { asset: "gv-tree-cherry-pink", flowers: ["gv-flowers-daisies-white", "gv-flowers-tulips-red"] },
  { asset: "gv-well", flowers: ["gv-flowers-marigolds-orange", "gv-flowers-daisies-yellow"] },
  { asset: "gv-tree-golden-shower", flowers: ["gv-flowers-lavender", "gv-flowers-daisies-violet"] },
  { asset: "gv-statue-cat-gold", flowers: ["gv-flowers-roses-red", "gv-flowers-tulips-yellow"] },
  { asset: "gv-tree-maple-orange", flowers: ["gv-flowers-meadow", "gv-flowers-marigolds-yellow"] },
  { asset: "gv-wishing-well-teal", flowers: ["gv-flowers-roses-pink", "gv-flowers-daisies-white"] },
] as const;
/** A compass where the avenue crosses the main street: shares of its size from west to east and from north to south. The same terracotta as the ring of the square. */
const TERRACOTTA: FloorLook = ["cobbles", "#b56a4a"], PALE: FloorLook = ["slabs", "#dcc79c"];
const ROSETTE: readonly (readonly [across: number, along: number, look: FloorLook])[] = [[0.8, 0.74, TERRACOTTA], [0.64, 0.59, PALE], [0.13, 0.56, TERRACOTTA], [0.61, 0.12, TERRACOTTA], [0.24, 0.22, TERRACOTTA], [0.1, 0.092, PALE]];
/** A signpost beside the avenue: its arms reach over the grass, only its foot needs room. */
const SIGN = { crown: 0.3, hides: 0.7 } as const, SIGN_ASIDE_M = AVENUE_M / 2 + 0.55;
const MAP_ASIDE_M = [3.9, 4.5, 5.2, 6] as const, MAP_NORTH_M = 2.6;
const BED_M = 2.7, FREE = { crown: 0.5, hides: 1, over: TAKEN } as const, BED_FROM_M = 6;

/** The round places where the avenue meets a lane: each has something else in its middle, so that one can say where to meet. */
export function dressCrossings(ground: FreeGround, plan: VillagePlan, pick: SeededPick): void {
  const middles = pick.shuffled(MIDDLES);
  plan.crossings.filter(({ main, size }) => !main && size > BED_FROM_M).forEach(({ x, z, size }, i) => {
    const { asset, flowers } = middles[i % middles.length]!, corner = size / 2 + 0.25;
    ground.map.floor(`bed-${i + 1}`, { x, z, width: BED_M, depth: BED_M * 0.92 }, ["soil"], { shape: "round" });
    ground.put(asset, x, z - 0.1, 0, FREE);
    [[-0.75, 0.75], [0.75, 0.75], [-0.95, -0.55], [0.95, -0.55]].forEach(([dx, dz], n) => ground.map.prop(flowers[n % 2]!, x + dx!, z + dz!));
    signpost(ground, x, [z - 2.9, z - 3.4, z + 3.4, z + 4], i % 2 ? 1 : -1);
    ground.putNear("gv-bench-park-honey", [[x + corner, z + 2.4], [x - corner, z + 2.4], [x + corner + 0.4, z - 2.3]]);
  });
  const middle = plan.crossings.find(({ main }) => main);
  // Laid after the square, whose paving would cut it.
  if (middle) ROSETTE.forEach(([across, along, look], i) => ground.map.floor(`rosette-${i + 1}`, { x: middle.x, z: middle.z, width: middle.size * across, depth: middle.size * along }, look, { shape: "round" }));
  if (!middle) return;
  for (const side of [-1, 1] as const) signpost(ground, middle.x, [middle.z - 4.4, middle.z - 5], side);
  // Whoever arrives finds a map of the village on the way to the houses.
  ground.putNear("gv-village-map", [-1, 1].flatMap((side) => MAP_ASIDE_M.flatMap((dx) => [0, 0.4, 0.8].map((dz) => [middle.x + side * dx, middle.z - MAP_NORTH_M - dz] as const))), 0, { hides: 0.6 });
}

/** On the given side of the avenue, or on the other one. */
function signpost(ground: FreeGround, x: number, rows: readonly number[], side: 1 | -1): void {
  ground.putNear("gv-signpost", [side, -side].flatMap((to) => [0, 0.2, -0.2].flatMap((more) => rows.map((z) => [x + to * (SIGN_ASIDE_M + more), z] as const))), 0, SIGN);
}
