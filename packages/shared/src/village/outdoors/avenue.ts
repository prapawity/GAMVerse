import { MapPen, type Turn } from "../mapPen.js";
import { AVENUE_M, type VillagePlan } from "../villagePlan.js";
import { type FreeGround, OPEN, type PutOptions, TAKEN, WAY } from "./freeGround.js";

/** One stretch of the avenue between two round places: one tree and one colour of flowers. */
type Stretch = { tree: string; flowers: string; bench: string };
const STRETCHES: readonly Stretch[] = [
  { tree: "gv-tree-cherry-pink", flowers: "gv-flowers-tulips-red", bench: "gv-bench-park-honey" },
  { tree: "gv-tree-golden-shower", flowers: "gv-flowers-lavender", bench: "gv-bench-park-teal" },
  { tree: "gv-tree-maple-red", flowers: "gv-flowers-marigolds-yellow", bench: "gv-bench-park-navy" },
  { tree: "gv-tree-cherry-white", flowers: "gv-flowers-roses-pink", bench: "gv-bench-park-coral" },
  { tree: "gv-tree-maple-orange", flowers: "gv-flowers-daisies-white", bench: "gv-bench-park-honey" },
];
/** The strip of flowers, lamps and seats beside the paving, and the trees behind it. */
const KERB_M = 0.16, LAMP_X_M = AVENUE_M / 2 + 0.65, TREE_X_M = 3.75;
/** Beds of flowers and seats differ in depth; all of them begin at the kerb. */
const besideKerb = (asset: string): number => AVENUE_M / 2 + KERB_M + MapPen.size(asset).depth / 2;
const STRIP: PutOptions = { hides: 1, over: TAKEN | OPEN | WAY }, LAMP: PutOptions = { hides: 1, over: TAKEN | OPEN, crown: 0.9 };
/** Crowns may lean over the roof line and the flowers a little; this much ground is theirs. */
const TREE_ROOM_M = 1.7, treeOptions = (tree: string): PutOptions => ({ crown: TREE_ROOM_M / MapPen.size(tree).width, hides: 0.4 });
type Thing = { asset: string; /** Distance from the middle of the avenue. */ x: number; z: number; turned: boolean; options: PutOptions };
type Group = { long: number; /** Metres from one group to the next of its sort. */ every: number; things: readonly Thing[] };
const LAMP_THING: Thing = { asset: "gv-street-lamp-black", x: LAMP_X_M, z: 0.3, turned: false, options: LAMP };
/** From north to south: a tree with a block of flowers beside and south of it; a lamp and a seat south of it. So no crown and no post stands before a seat. The trees choose their places first. */
const groupsOf = ({ tree, flowers, bench }: Stretch): readonly Group[] => [
  { long: 3.4, every: 6.25, things: [{ asset: tree, x: TREE_X_M, z: 1.1, turned: false, options: treeOptions(tree) }, { asset: flowers, x: besideKerb(flowers), z: 0.7, turned: true, options: STRIP }, { asset: flowers, x: besideKerb(flowers), z: 2.5, turned: true, options: STRIP }] },
  { long: 2.7, every: 6.25, things: [LAMP_THING, { asset: bench, x: besideKerb(bench), z: 1.6, turned: true, options: STRIP }] },
  // A short stretch has no room for seats, but it gets light.
  { long: 0.6, every: 9.5, things: [LAMP_THING] },
];
const ROUNDING_M = 0.01, FROM_ROUND_M = 3.6, SHORTEST_M = 4, STEP_M = 0.25, SIDES = [-1, 1] as const;

/** The avenue is the most beautiful way of the village: a planted alley with lamps and seats. Everything stands in pairs, one on each side. */
export function dressAvenue(ground: FreeGround, plan: VillagePlan): void {
  const stretches = plan.ways.filter(({ kind, area }) => kind === "avenue" && area.width > AVENUE_M - ROUNDING_M && area.depth > SHORTEST_M + 2 * FROM_ROUND_M).sort((a, b) => b.area.z - a.area.z);
  stretches.forEach(({ area }, i) => {
    const from = area.z - area.depth / 2 + FROM_ROUND_M, to = area.z + area.depth / 2 - FROM_ROUND_M, turn = (side: number, turned: boolean): Turn => !turned ? 0 : side < 0 ? 1 : 3;
    // Where a path to a side door crosses, the pair moves on.
    const [trees, seats, light] = groupsOf(STRETCHES[i % STRETCHES.length]!) as [Group, Group, Group];
    let lit = false;
    for (const group of [trees, seats, light]) if (group !== light || !lit) for (let z = from; z + group.long <= to + STEP_M;) {
      const { every, things } = group;
      if (!things.every(({ asset, x, z: dz, turned, options }) => SIDES.every((side) => ground.fits(asset, area.x + side * x, z + dz, turn(side, turned), options)))) { z += STEP_M; continue; }
      for (const { asset, x, z: dz, turned, options } of things) for (const side of SIDES) ground.put(asset, area.x + side * x, z + dz, turn(side, turned), options);
      if (group === seats) lit = true;
      z += every;
    }
  });
}

const POT_BACK_M = 0.75, PASS_M = 1.6;
const besideStair = (area: { x: number; width: number }) => [-1, 1].map((side) => ({ side, x: area.x + side * (area.width / 2 + 0.75) }));
/** Every wide stair has a lamp on both sides. Its foot stays free, because people turn there to walk along the edge. */
export function dressStairs(ground: FreeGround, { steps }: VillagePlan): void {
  for (const { area } of steps) if (area.width >= AVENUE_M) for (const { x } of besideStair(area)) ground.put("gv-lantern-post", x, area.z + 0.35, 0, { hides: 1, crown: 0.6, over: TAKEN | WAY });
}
/** Pots at the head of every wide stair, where people can still walk past behind them. Comes after the viewpoint, which may lie close by. */
export function dressStairHeads(ground: FreeGround, { steps }: VillagePlan): void {
  for (const { area } of steps) if (area.width >= AVENUE_M) for (const { side, x } of besideStair(area)) {
    const z = area.z - area.depth / 2 - POT_BACK_M;
    if (ground.isFree({ x, z: z - PASS_M, width: 2 * PASS_M, depth: PASS_M }, TAKEN)) ground.put("gv-planter-square-grass-clay", x + side * 0.1, z, 0, { hides: 1, over: TAKEN | WAY });
  }
}
