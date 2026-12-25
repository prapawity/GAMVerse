import type { SeededPick } from "../seededPick.js";
import { AVENUE_M, STREET_M, type VillagePlan } from "../villagePlan.js";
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
/** A signpost beside the avenue: its arms reach over the grass, only its foot needs room. */
const SIGN = { crown: 0.3, hides: 0.7 } as const, SIGN_ASIDE_M = AVENUE_M / 2 + 0.55;
const BED_M = 2.7, FREE_M = { crown: 0.5, hides: 1, over: TAKEN } as const;

/** The round places where the avenue meets a lane: each has something else in its middle, so that one can say where to meet. */
export function dressCrossings(ground: FreeGround, plan: VillagePlan, pick: SeededPick): void {
  const middles = pick.shuffled(MIDDLES);
  plan.crossings.filter(({ main }) => !main).forEach(({ x, z, size }, i) => {
    const { asset, flowers } = middles[i % middles.length]!, corner = size / 2 + 0.25;
    ground.map.floor(`bed-${i + 1}`, { x, z, width: BED_M, depth: BED_M * 0.92 }, ["soil"], { shape: "round" });
    ground.put(asset, x, z - 0.1, 0, FREE_M);
    [[-0.75, 0.75], [0.75, 0.75], [-0.95, -0.55], [0.95, -0.55]].forEach(([dx, dz], n) => ground.map.prop(flowers[n % 2]!, x + dx!, z + dz!));
    signpost(ground, x, [z - 2.9, z - 3.4, z - 4, z + 3.4, z + 4], i % 2 ? 1 : -1);
    ground.putNear("gv-bench-park-honey", [[x + corner, z + 2.4], [x - corner, z + 2.4], [x + corner + 0.4, z - 2.3]]);
  });
  const middle = plan.crossings.find(({ main }) => main);
  if (!middle) return;
  signpost(ground, middle.x, [middle.z - 4.6, middle.z - 5.2], 1);
}

/** On the given side of the avenue, or on the other one. */
function signpost(ground: FreeGround, x: number, rows: readonly number[], side: 1 | -1): void {
  ground.putNear("gv-signpost", [side, -side].flatMap((to) => [0, 0.2, -0.2].flatMap((more) => rows.map((z) => [x + to * (SIGN_ASIDE_M + more), z] as const))), 0, SIGN);
}

/** Where the main street leaves the village: a gate of stone walls, a stop for the bus on one side and vehicles on the other. */
export function dressGates(ground: FreeGround, plan: VillagePlan): void {
  const middle = plan.crossings.find(({ main }) => main)?.z ?? 0, north = middle - STREET_M / 2 - 0.65, south = middle + STREET_M / 2 + 0.65;
  for (const side of [-1, 1]) {
    const gate = side * (plan.width / 2 - 3);
    for (const [z, away] of [[north, -1], [south, 1]] as const) { ground.put("gv-stone-wall-end", gate, z, 0, FREE_M); for (const step of [1.3, 2.6, 3.9]) ground.put("gv-tree-cypress-deep", gate, z + away * step, 0, FREE_M); }
    const inside = (metres: number) => gate - side * metres;
    if (side < 0) { ground.putNear("gv-bus-stop-teal", [[inside(3), north - 0.3], [inside(4), north - 0.3], [inside(3), south + 0.6]]); ground.putNear("gv-park-bin-teal", [[inside(5.6), north], [inside(6.6), north]]); }
    else { ground.putNear("gv-tuk-tuk-teal", [[inside(2.6), north - 0.3], [inside(2.6), south + 0.7]]); ground.putNear("gv-bike-rack", [[inside(5), north], [inside(5), south + 0.4]]); }
  }
}
