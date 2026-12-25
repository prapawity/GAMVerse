import type { GroundsDesign } from "../designTypes.js";
import { Land } from "./land.js";

const TREE_STEP_M = 3.4, WAY_M = 1.8, TERRACE_M = 0.25;
const PATH: readonly [look: "gravel", colour: string] = ["gravel", "#c9a878"];
const ROWS = [["gv-tree-fruit-red", "gv-tree-fruit-green"], ["gv-tree-mango", "gv-tree-fruit-orange"]] as const;
const BLANKETS = ["coral", "teal", "mustard", "navy"] as const, HARVEST = ["fruit-bowl", "watermelon", "bread-basket"] as const;

/** Fruit trees on low terraces, blankets in their shade, and bees. */
export const ORCHARD: GroundsDesign = {
  id: "orchard", name: { en: "Orchard", th: "สวนผลไม้" }, minWidth: 16, minDepth: 9, kind: "place", colour: "#c94f3d",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, x = width / 2;
    land.hill(["grass"], x, depth * 0.34, width - 0.6, depth * 0.62, TERRACE_M); land.hill(["flowers"], x, depth * 0.22, width - 4.4, depth * 0.38, 2 * TERRACE_M);
    const south = depth * 0.72, laneD = 1.6, half = x - WAY_M / 2 - 0.3, each = Math.floor(half / TREE_STEP_M);
    pen.rug(PATH, x, depth / 2, WAY_M, depth); pen.rug(PATH, x, south, width, laneD); land.round(PATH, x, south, 4, 3);
    ROWS.forEach((trees, row) => {
      for (const side of [-1, 1]) for (let i = 0; i < each; i += 1) pen.put(trees[(i + (side > 0 ? 1 : 0)) % 2]!, x + side * (WAY_M / 2 + 1.6 + row * 0.5 + i * TREE_STEP_M), row ? south - 1.5 : depth * 0.2 + 0.6);
    });
    // Blankets lie in the shade between the rows.
    for (const side of [-1, 1]) for (let i = 0; i < each; i += 1) if ((i + (side > 0 ? 1 : 0)) % 2 === 0) pen.put(`gv-picnic-blanket-${BLANKETS[(i + (side > 0 ? 2 : 0)) % 4]!}`, x + side * (WAY_M / 2 + 3.1 + i * TREE_STEP_M), depth * 0.33);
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
