import type { GroundsDesign } from "../designTypes.js";
import { Land } from "./land.js";

const LOW_M = 0.5, TOP_M = 1, LARGE_FROM_M = 25, STONE_STEP_M = 1.9;
const SUPPER = ["grilled-pork", "coconut-pancakes", "mango-sticky-rice"] as const;

/** Tents around a fire at the foot of a small hill with a telescope on top. */
export const CAMP_HILL: GroundsDesign = {
  id: "camp", name: { en: "Camp site", th: "ลานแคมป์" }, minWidth: 16, minDepth: 9, kind: "place", colour: "#d97b2b",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, large = width >= LARGE_FROM_M, x = width / 2, fireX = width * 0.25, fireZ = depth * 0.6, hillW = Math.min(width * 0.48, 12), hillX = width - 0.5 - hillW / 2, hillD = depth * 0.68, hillZ = depth * 0.42, topX = hillX + hillW * 0.08, topZ = hillZ - hillD * 0.12, slope = land.slope(TOP_M), low = slope * LOW_M, top = slope * TOP_M;
    pen.rug(["gravel"], x, depth / 2, 1.9, depth); land.round(["gravel"], (x + fireX) / 2, fireZ, x - fireX + 1, 2.6); pen.rug(["gravel"], fireX / 2, fireZ, fireX, 1.6);
    land.round(["sand", "#cda267"], fireX, fireZ, 7, 5.6);
    land.hill(["grass"], hillX, hillZ, hillW, hillD, low); land.hill(["grass", "#6fb04a"], topX, topZ, hillW * 0.6, hillD * 0.54, top);
    const stepsX = hillX - hillW * 0.2, south = hillZ + (hillD / 2) * Math.sqrt(1 - 0.16);
    pen.rug(["gravel"], (x + stepsX) / 2 + 0.3, south + 1.1, stepsX - x + 1.8, 1.4); land.stairs("south", stepsX, south + 0.1, 1.8, 1.6, 0, low); land.stairs("south", topX - hillW * 0.13, topZ + hillD * 0.245, 1.5, 1.4, low, top);
    // Around the fire.
    pen.put("gv-campfire", fireX, fireZ);
    pen.put("gv-fallen-log", fireX, fireZ - 1.75); pen.put("gv-tree-stump", fireX - 2, fireZ - 0.1, 1); pen.put("gv-tree-stump", fireX + 2, fireZ, 3); pen.put("gv-fallen-log", fireX + 0.2, fireZ + 1.8, 2);
    pen.put("gv-guitar-acoustic-honey", fireX + 1.7, fireZ - 1.5); pen.put("gv-dog-sleeping-golden", fireX - 1.7, fireZ + 1.5);
    pen.put("gv-tent-teal", fireX - 2.7, 2); pen.put("gv-tent-mustard", fireX + 0.3, 1.6); pen.put("gv-log-basket-honey", fireX + 2.2, 1.6); pen.put("gv-path-light-coral", fireX - 1.2, 2.6);
    // On the hill.
    pen.put("gv-tent-coral", topX + hillW * 0.1, topZ - hillD * 0.02); pen.put("gv-telescope-navy", topX - hillW * 0.16, topZ - hillD * 0.07);
    pen.put("gv-tree-pine-deep", hillX + hillW * 0.38, hillZ + 0.4); pen.put("gv-hammock-coral", hillX + hillW * 0.14, hillZ + hillD * 0.33); pen.put("gv-mushrooms", hillX - hillW * 0.36, hillZ + 0.9);
    // Supper at the foot of the hill.
    const supperX = width - 2.2, supperZ = depth - 1.6, table = pen.put("gv-picnic-table-honey", supperX, supperZ);
    SUPPER.forEach((food, i) => pen.on(table, `gv-food-${food}`, (i - 1) * 0.7)); pen.put("gv-picnic-bench-honey", supperX, supperZ - 0.9); pen.put("gv-picnic-bench-honey", supperX, supperZ + 0.95, 2);
    pen.put("gv-barbecue-coral", supperX - 2.5, supperZ + 0.4);
    // The wood in the west, and a trail of stones to the lane.
    if (depth > 11) pen.put("gv-tree-pine-green", 1.2, depth * 0.44); pen.put("gv-tree-pine-deep", 1.4, depth - 0.7); pen.put("gv-squirrel", 2.7, depth - 0.8); pen.put("gv-bush-berries-red", 4.2, depth - 0.7);
    for (let z = fireZ + 3.6; z < depth - 0.6; z += STONE_STEP_M) pen.put("gv-stepping-stones", fireX + 1.2, z, 1);
    if (large) { pen.put("gv-rocks-mossy", 1.4, 1.2); land.offer("gv-camping-set-moss", x - 2.9, 2.2); pen.put("gv-bicycle-teal", x - 2.2, depth - 2.2); }
    land.wild(["gv-flowers-meadow", "gv-tall-grass-green", "gv-flowers-daisies-white", "gv-rocks-small"], Math.round(width * depth / 26));
  },
};
