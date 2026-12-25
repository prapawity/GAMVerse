import type { GroundsDesign } from "../designTypes.js";
import { Land, ring } from "./land.js";

const LOW_M = 0.5, TOP_M = 1, WAY_M = 2.4;
/** The colours of the rainbow, from west to east around the foot of the hill. */
const RAINBOW = ["tulips-red", "marigolds-orange", "tulips-yellow", "daisies-white", "lavender", "daisies-violet", "tulips-pink", "roses-red"] as const;

/** A hill with a big tree on top, flowers in the colours of the rainbow and a balloon that is ready to go. */
export const FLOWER_HILL: GroundsDesign = {
  id: "hill", name: { en: "Rainbow garden", th: "สวนสายรุ้ง" }, minWidth: 16, minDepth: 9, kind: "place", colour: "#c95f9a",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, x = width / 2, hillW = Math.min(width - 3, 24), hillD = depth * 0.72, z = depth * 0.43, topW = hillW * 0.56, topD = hillD * 0.56, topZ = z - hillD * 0.1, slope = land.slope(TOP_M), low = slope * LOW_M, top = slope * TOP_M;
    pen.rug(["gravel"], x, depth - 1.2, WAY_M, 2.4); land.round(["soil"], x, z + 0.75, hillW + 2.2, hillD + 1);
    land.hill(["grass"], x, z, hillW, hillD, low); land.hill(["grass", "#6fb04a"], x, topZ, topW, topD, top);
    land.stairs("south", x, z + hillD / 2, WAY_M, 1.8, 0, low); land.stairs("south", x, topZ + topD / 2, WAY_M - 0.6, 1.5, low, top);
    // A second way up from the lane in the north.
    const northX = x - hillW * 0.3, edgeZ = z - hillD * 0.4;
    pen.rug(["gravel"], northX, edgeZ / 2, 1.8, edgeZ); land.stairs("north", northX, edgeZ, 1.8, 1.4, 0, low);
    pen.put("gv-tree-oak-green", x, topZ - 0.5);
    const beds = 2 * Math.round(hillW * 0.55);
    ring(beds, x, z + 0.75, hillW / 2 + 0.35, hillD / 2 + 0.05, (px, pz, i) => { if (Math.abs(px - x) > WAY_M / 2 + 0.8) pen.put(`gv-flowers-${RAINBOW[Math.floor((i * RAINBOW.length) / beds)]!}`, px, pz); }, 0.52, -0.54);
    // On top one looks far over the village.
    pen.put("gv-bench-park-white", x - topW * 0.3, topZ + 0.1); pen.put("gv-telescope-teal", x + topW * 0.28, topZ + 0.4); pen.put("gv-flowers-roses-pink", x + topW * 0.24, topZ - topD * 0.2); pen.put("gv-bird-house-coral", x - topW * 0.16, topZ - topD * 0.32);
    // Half way up: places to rest and two clipped guards beside the steps.
    const half = z + hillD * 0.3;
    if (depth > 11) { pen.put("gv-topiary-bunny-spring", x - WAY_M / 2 - 0.6, half + hillD * 0.04); pen.put("gv-topiary-cat-green", x + WAY_M / 2 + 0.7, half + hillD * 0.04); }
    pen.put("gv-picnic-blanket-coral", x - hillW * 0.29, half - 0.3); pen.put("gv-bench-swing-rose", x + hillW * 0.29, half - 0.7); pen.put("gv-bush-hydrangea-blue", x - hillW * 0.4, z); pen.put("gv-bush-hydrangea-pink", x + hillW * 0.4, z - 0.3);
    pen.put("gv-air-balloon-coral", 1.5, depth - 1.4); pen.put("gv-signpost", x + WAY_M / 2 + 1, depth - 0.3); pen.put("gv-bicycle-teal", width - 1.8, depth - 0.7);
    pen.put("gv-tree-birch-spring", 1.1, 2.3); pen.put("gv-tree-cherry-pink", width - 1.5, 2.6);
    land.wild(["gv-flowers-daisies-white", "gv-flowers-meadow", "gv-flowers-daisies-pink"], Math.round(width * depth / 30));
  },
};
