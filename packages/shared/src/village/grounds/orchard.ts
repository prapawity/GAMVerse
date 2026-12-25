import type { GroundsDesign } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { Land } from "./land.js";

const TREE_STEP_M = 3.4, WAY_M = 1.8, TERRACE_M = 0.25;
/** Terraces are ellipses: the share of the depth where each one has its middle, and how far it reaches from there. */
const LOW = { middle: 0.34, reach: 0.31, inset: 0.3 } as const, HIGH = { middle: 0.2, reach: 0.17, inset: 2.2 } as const;
/** Half a blanket, and how far its middle stays away from the edge of a terrace. */
const BLANKET_HALF_M = 1.15, BLANKET_EDGE_M = 0.95;
const PATH: readonly [look: "gravel", colour: string] = ["gravel", "#c9a878"];
const ROWS = [["gv-tree-fruit-red", "gv-tree-fruit-green"], ["gv-tree-mango", "gv-tree-fruit-orange"]] as const;
const BLANKETS = ["coral", "teal", "mustard", "navy"] as const, HARVEST = ["fruit-bowl", "watermelon", "bread-basket"] as const;

/** Fruit trees on low terraces, blankets in their shade, and bees. */
export const ORCHARD: GroundsDesign = {
  id: "orchard", name: { en: "Orchard", th: "สวนผลไม้" }, minWidth: 16, minDepth: 9, kind: "place", colour: "#c94f3d",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, x = width / 2;
    [LOW, HIGH].forEach(({ middle, reach, inset }, i) => land.hill([i ? "flowers" : "grass"], x, depth * middle, width - 2 * inset, depth * reach * 2, (i + 1) * TERRACE_M));
    const south = depth * 0.72, laneD = 1.6, half = x - WAY_M / 2 - 0.3, each = Math.floor(half / TREE_STEP_M);
    land.path(PATH, x, WAY_M, 0.6, south); pen.rug(PATH, x, south, width - 2, laneD); land.round(PATH, x, south, 4, 3);
    // In the southern row every second place is a glade: a blanket lies there in the shade of the trees behind it, all of it on one terrace.
    for (const side of [-1, 1]) for (let i = 0; i < each; i += 1) {
      const kind = side > 0 ? 1 : 0, at = (extra: number) => x + side * (WAY_M / 2 + 1.6 + extra + i * TREE_STEP_M);
      pen.put(ROWS[0][(i + kind) % 2]!, at(0), depth * 0.2 + 0.4);
      if ((i + kind) % 2 === 0) { pen.put(`gv-picnic-blanket-${BLANKETS[(i + kind * 2) % 4]!}`, at(0.4), glade(pen, WAY_M / 2 + 2 + i * TREE_STEP_M)); continue; }
      pen.put(ROWS[1][(i + kind) % 2]!, at(0.5), south - 1.5); land.offer("gv-harvest-crates", at(0.5), south - 0.95 - laneD / 2);
    }
    pen.put("gv-picking-ladder", x - WAY_M / 2 - 1.6, depth * 0.2 + 1.65);
    // South-west: the bees and their flowers. South-east: the harvest is for sale.
    const lowZ = (south + laneD / 2 + depth) / 2, lowD = depth - south - laneD / 2;
    land.round(["flowers"], half / 2, lowZ, half, lowD + 0.4);
    for (let i = 0; i * 1.9 < half - 3; i += 1) { pen.put("gv-beehive", 1.4 + i * 1.9, lowZ - 0.2 + (i % 2) * 0.4); pen.put("gv-flowers-lavender", 1.6 + i * 1.9, depth - 0.45); }
    pen.put("gv-juice-stand-coral", x + WAY_M / 2 + 1.5, lowZ + 0.4); if (half > 8) pen.put("gv-wheelbarrow-teal", width - 1.4, lowZ + 0.6); if (half > 11) pen.put("gv-cart-fruit-coral", x + WAY_M / 2 + 8, lowZ + 0.4);
    const table = pen.put("gv-picnic-table-honey", x + WAY_M / 2 + 4.4, lowZ); HARVEST.forEach((food, i) => pen.on(table, `gv-food-${food}`, (i - 1) * 0.7)); pen.put("gv-picnic-bench-honey", x + WAY_M / 2 + 4.4, lowZ + 0.9, 2);
    pen.put("gv-squirrel", x - 1.6, south - 1.2); pen.put("gv-rabbit-white", x + 1.8, depth * 0.36); pen.put("gv-bird-house-teal", x + 1.5, 1.2); pen.put("gv-cat-stretching-ginger", x - 2, south + 0.2);
    land.wild(["gv-flowers-daisies-white", "gv-flowers-meadow", "gv-tall-grass-green", "gv-flowers-daisies-yellow"], Math.round(width * depth / 22));
  },
};

/** Where a blanket lies on the lower terrace, `out` metres beside the middle: off its southern edge, and below the upper terrace. */
function glade(pen: RoomPen, out: number): number {
  const edge = ({ middle, reach, inset }: typeof LOW | typeof HIGH, at: number) => pen.depth * (middle + reach * Math.sqrt(Math.max(0, 1 - (at / (pen.width / 2 - inset)) ** 2)));
  return Math.max(edge(HIGH, out - BLANKET_HALF_M) + BLANKET_EDGE_M, edge(LOW, out + BLANKET_HALF_M) - BLANKET_EDGE_M);
}
