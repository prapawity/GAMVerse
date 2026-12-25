import type { GroundsDesign } from "../designTypes.js";
import { Land } from "./land.js";

const WALK_M = 1.5, BANK_M = 0.8, WAY_M = 2, PLANK_M = 1.3, PLATFORM_M = 3;
/** With this much width there is a second bridge, and a pavilion beside the water. */
const LARGE_FROM_M = 25;
/** The young ones swim after the duck in a bow: how far behind it and how far beside its line. */
const DUCKLINGS = [["white", 1.05, -0.12], ["yellow", 1.8, -0.5], ["yellow", 2.75, -0.72]] as const;
const WILD = ["gv-flowers-meadow", "gv-flowers-daisies-white", "gv-tall-grass-green", "gv-flowers-daisies-violet", "gv-rocks-small"] as const;

/** A lake with a round walk, a bridge to an island with an old willow, and a jetty to sit in the sun. */
export const POND_GARDEN: GroundsDesign = {
  id: "pond", name: { en: "Lotus pond", th: "สระบัว" }, minWidth: 16, minDepth: 11, kind: "place", colour: "#3596cb",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, large = width >= LARGE_FROM_M, x = width / 2, z = depth / 2 + 0.2, walkW = width - (large ? 3 : 1.2), walkD = depth - 0.9;
    const bankW = walkW - 2 * WALK_M, bankD = walkD - 2 * WALK_M, waterW = bankW - 2 * BANK_M, waterD = bankD - 2 * BANK_M, west = x - waterW / 2, islandX = x + waterW * 0.2, islandW = Math.min(5.6, waterW * 0.36), islandD = Math.min(3.8, waterD * 0.56), north = z - waterD / 2, south = z + waterD / 2;
    land.path(["gravel"], x, WAY_M, 0.8, depth - 0.8); pen.rug(["gravel"], x, z, width, WAY_M);
    land.round(["gravel"], x, z, walkW, walkD); land.round(["grass"], x, z, bankW, bankD);
    land.round(["water"], x, z, waterW, waterD); land.round(["water"], x - waterW * 0.26, z + 0.5, waterW * 0.4, waterD - 0.2);
    land.round(["grass"], islandX, z - 0.1, islandW, islandD);
    // The bridge to the island; on a long way over the water a round deck lies in between.
    const from = west - 0.9, to = islandX - islandW / 2 + 0.6, bridges = large ? 2 : 1, stepX = (to - from) / bridges;
    pen.rug(["deck"], (from + to) / 2, z, to - from, PLANK_M);
    if (large) { land.round(["deck"], (from + to) / 2, z, PLATFORM_M); pen.put("gv-bench-park-white", (from + to) / 2, z - 1.05); }
    for (let i = 0; i < bridges; i += 1) pen.put("gv-pond-bridge-honey", from + (i + 0.5) * stepX + (large ? (i ? 0.4 : -0.4) : 0), z);
    pen.put("gv-tree-willow-spring", islandX + islandW * 0.2, z - 0.2); pen.put("gv-bench-stone", islandX - islandW * 0.22 + 0.3, z - 0.35); pen.put("gv-stone-lantern", islandX - 0.1, z + islandD * 0.32); pen.put("gv-flowers-meadow", islandX + islandW * 0.24, z + 0.9);
    // The jetty in the north, where one looks over the water.
    const jettyX = x - waterW * 0.12;
    pen.rug(["deck"], jettyX, north + 0.5, 3.4, 2.4);
    pen.put("gv-deck-chair-coral", jettyX - 1, north + 0.5); pen.put("gv-deck-chair-mustard", jettyX + 1, north + 0.5); pen.put("gv-side-table-basket-honey", jettyX, north + 0.2);
    // On the water and along its edge.
    const lotus: readonly (readonly [string, number, number])[] = [["lotus-pink", 0.33, 0.24], ["lotus-white", -0.3, 0.36], ["lily-pads", -0.16, 0.3], ["lotus-violet", 0.12, 0.38], ["lily-pads", 0.38, -0.12], ["lotus-pink", -0.33, -0.22], ["lily-pads", 0.24, 0.36]];
    for (const [kind, dx, dz] of lotus) pen.put(`gv-${kind}`, x + dx * waterW, z + dz * waterD);
    const duckX = x - waterW * 0.04, duckZ = z + waterD * 0.3;
    pen.put("gv-duck-mallard", duckX, duckZ, 1); DUCKLINGS.forEach(([colour, back, off]) => pen.put(`gv-duck-${colour}`, duckX - back, duckZ + off, 1));
    for (const [dx, dz] of [[-0.44, -0.3], [-0.38, -0.4], [0.3, -0.42], [0.38, -0.36], [0.47, 0.2]] as const) pen.put("gv-reeds", x + dx * waterW, z + dz * waterD);
    pen.put("gv-rocks-mossy", x + waterW * 0.42, z + waterD * 0.36); pen.put("gv-rocks-mossy", x - waterW * 0.1, south + 0.05); pen.put("gv-reeds", x - waterW * 0.1 - 1.2, south + 0.35); pen.put("gv-turtle", x + waterW * 0.05, south + 0.35, 3); pen.put("gv-frog-prince", x - waterW * 0.46, z + 1.1);
    pen.put("gv-bench-park-honey", x + waterW * 0.24, north - 0.6);
    // Trees in the corners, the pavilion where there is room for it.
    pen.put("gv-tree-birch-spring", 1.4, 2.1); pen.put("gv-tree-birch-green", 2.9, 1.5); pen.put("gv-bush-hydrangea-blue", 1, 3.2);
    if (large) { land.round(["gravel"], width - 2.6, 3.2, 5, 5); pen.put("gv-gazebo-teal", width - 2, 2.4); } else { pen.put("gv-tree-maple-gold", width - 1.6, 2.2); pen.put("gv-bush-hydrangea-violet", width - 3, 1.2); }
    pen.put("gv-tree-round-deep", 1.2, depth - 0.8); pen.put("gv-bush-flowers-pink", 2.6, depth - 0.7);
    pen.put("gv-bush-berries-red", width - 2.6, depth - 0.7); pen.put("gv-bird-bath", width - 1, depth - 1.2);
    for (const [dx, dz] of [[-0.33, -0.36], [0.33, -0.36], [-0.33, 0.36], [0.33, 0.36]] as const) pen.put("gv-path-light-teal", x + dx * walkW * 1.06, z + dz * walkD * 1.06);
    land.wild(WILD, Math.round(width * depth / 26));
  },
};
