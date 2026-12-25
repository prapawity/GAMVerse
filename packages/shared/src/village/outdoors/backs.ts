import { MapPen } from "../mapPen.js";
import type { SeededPick } from "../seededPick.js";
import { VILLAGE_BEHIND_M, type VillageLot, type VillagePlan } from "../villagePlan.js";
import { FreeGround, OPEN, TAKEN } from "./freeGround.js";
import { lineUp, SHORTEST_LINE_M } from "./lineUp.js";

/** What grows or stands along the back of a house, beside the lane behind it: one kind per house, so that neighbours differ. The trees are slender: a crown over the wall would hide what hangs on it. */
type Edging = { pieces: readonly string[]; gap: number; trees: readonly string[] };
const EDGINGS: readonly Edging[] = [
  { pieces: ["gv-hedge-low-straight-green"], gap: 0, trees: ["gv-tree-birch-spring", "gv-tree-young-spring"] },
  { pieces: ["gv-fence-picket-straight-white", "gv-fence-picket-straight-white", "gv-flowers-tulips-mixed"], gap: 0.05, trees: ["gv-tree-young-pink", "gv-tree-birch-green"] },
  { pieces: ["gv-bush-hydrangea-blue", "gv-bush-round-deep", "gv-bush-hydrangea-pink", "gv-flowers-daisies-white"], gap: 0.35, trees: ["gv-tree-cypress-green"] },
  { pieces: ["gv-fence-rail-straight-honey", "gv-fence-rail-straight-honey", "gv-flowers-marigolds-orange"], gap: 0.05, trees: ["gv-tree-birch-gold", "gv-tree-young-green"] },
  { pieces: ["gv-hedge-low-straight-pink-flowers"], gap: 0, trees: ["gv-tree-young-pink", "gv-tree-birch-spring"] },
  { pieces: ["gv-stone-wall-straight", "gv-stone-wall-straight", "gv-bush-wide-green"], gap: 0.1, trees: ["gv-tree-cypress-deep"] },
  { pieces: ["gv-flowers-lavender", "gv-flowers-lavender", "gv-bush-round-spring"], gap: 0.3, trees: ["gv-tree-cypress-green", "gv-tree-birch-green"] },
  { pieces: ["gv-fence-bamboo-straight", "gv-fence-bamboo-straight", "gv-bush-hibiscus-red"], gap: 0.05, trees: ["gv-tree-young-green", "gv-tree-birch-spring"] },
];
const HOUSE_WALL_M = 0.2, CROWN_GAP_M = 0.3, TREES_M = { least: 3, most: 7 } as const, FEWER = 2.2;

/** The strip between the back of a house and the lane behind it. The wall hides its southern part, but crowns of trees look over the roof line. */
function backOf(ground: FreeGround, pick: SeededPick, { area: { x, z, width, depth } }: VillageLot, { pieces, gap, trees }: Edging, planted: boolean): void {
  const wall = z - depth / 2 - HOUSE_WALL_M, west = x - width / 2, east = x + width / 2;
  if (planted) lineUp(ground, pieces, gap, west + pick.between(0, 0.8), east, wall - VILLAGE_BEHIND_M + 0.75, undefined, SHORTEST_LINE_M);
  for (let at = west + pick.between(1, 3); at < east - 0.8; at += pick.between(TREES_M.least, TREES_M.most) * (planted ? 1 : FEWER)) { const tree = pick.from(trees); ground.put(tree, at, wall - MapPen.size(tree).depth / 2 - CROWN_GAP_M, 0, { hides: 0.3, over: TAKEN | OPEN }); }
}
export function dressBacks(ground: FreeGround, { lots, detail: { planted } }: VillagePlan, pick: SeededPick): void {
  const styles = pick.shuffled(EDGINGS);
  lots.filter(({ kind }) => kind === "team" || kind === "shared").sort((a, b) => a.row - b.row || a.area.x - b.area.x).forEach((lot, i) => backOf(ground, pick, lot, styles[i % styles.length]!, planted));
}
