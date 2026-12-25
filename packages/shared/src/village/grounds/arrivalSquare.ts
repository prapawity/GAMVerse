import type { GroundsDesign } from "../designTypes.js";
import { apart, Land, ring } from "./land.js";
import { parasolTable } from "./seats.js";

const PLAZA_M = 13.2, RING_M = 11, COURT_M = 9.6, BASIN_M = 6, POOL_M = 5.2, ISLET_M = 3;
/** The way from the lane in the north, where people arrive, and the one across. */
const WAY_M = 3.6;
/** With this much ground beside the plaza something stands there, with more of it a whole corner to sit. */
const SEATS_FROM_M = 4, WING_FROM_M = 5.2, BED_SHARE_M = 1.6, ROOMY_M = 6;
/** The garland hangs over the stairs down to the river. Without stairs in the middle, benches look at the water there. */
const GARLAND_M = 0.45, MIDDLE_M = 3, BALCONY = { side: 1.75, benches: 1.15, hedge: 0.35, telescope: 0.85 } as const;
/** Every corner blooms in its own colour, so that people can say where they meet: pink, yellow, violet or red. */
const CORNERS = [
  { dx: -1, dz: -1, tree: "gv-tree-cherry-pink", flowers: ["gv-flowers-tulips-pink", "gv-flowers-roses-pink"] },
  { dx: 1, dz: -1, tree: "gv-tree-golden-shower", flowers: ["gv-flowers-marigolds-yellow", "gv-flowers-daisies-white"] },
  { dx: -1, dz: 1, tree: "gv-tree-cherry-violet", flowers: ["gv-flowers-lavender", "gv-flowers-daisies-violet"] },
  { dx: 1, dz: 1, tree: "gv-tree-maple-red", flowers: ["gv-flowers-roses-red", "gv-flowers-marigolds-orange"] },
] as const;

/** Where everybody arrives: a round square with a fountain, benches around it and a board that says welcome. */
export const VILLAGE_SQUARE: GroundsDesign = {
  id: "square", name: { en: "Village square", th: "ลานหมู่บ้าน" }, minWidth: 14, minDepth: 14, kind: "place", colour: "#d9a441",
  draw(pen) {
    const land = new Land(pen), x = pen.width / 2, z = pen.depth / 2 + 0.2, side = (pen.width - PLAZA_M) / 2;
    CORNERS.forEach(({ dx, dz }) => land.round(["soil"], x + dx * 5.2, z + dz * 4.5, 6.4, 5.2));
    pen.rug(["paving"], x, z, pen.width, WAY_M); pen.rug(["paving"], x, pen.depth / 2, WAY_M, pen.depth);
    land.round(["paving"], x, z, PLAZA_M); land.round(["cobbles", "#b56a4a"], x, z, RING_M); land.round(["slabs", "#dcc79c"], x, z, COURT_M);
    land.hill(["slabs", "#a79bb0"], x, z, BASIN_M, BASIN_M, 0.25); land.round(["water"], x, z, POOL_M); land.round(["slabs", "#c9bfd0"], x, z, ISLET_M);
    pen.put("gv-fountain-large", x, z);
    ring(4, x, z, 2.1, 2.05, (px, pz, i) => pen.put(["gv-lotus-pink", "gv-lily-pads"][i % 2]!, px, pz), 0.125);
    pen.put("gv-duck-white", x - 2.05, z + 0.3, 1); pen.put("gv-duck-yellow", x + 2.05, z + 0.2, 3); pen.put("gv-duck-mallard", x + 0.3, z + 2.1, 1);
    CORNERS.forEach(({ dx, dz, tree, flowers }) => {
      const treeX = x + dx * Math.min(7.2, x - 1.5), treeZ = dz < 0 ? 2.6 : pen.depth - 1.1;
      land.plants(flowers, x + dx * 5.2, z + dz * 4.5, 6.4, 5.2, (px, pz) => apart(px, pz, x, z) > PLAZA_M / 2 + 0.4 && Math.abs(px - x) > WAY_M / 2 + (dz > 0 ? 1.6 : 0.6) && apart(px, pz, treeX, treeZ) > 0.8);
      pen.put(tree, treeX, treeZ);
      if (dx < 0 || dz > 0) pen.put("gv-bench-park-coral", x + dx * 2.6, z + dz * 3.9, dz < 0 ? 0 : 2);
      pen.put("gv-planter-square-topiary-navy", x + dx * 4.2, z + dz * 3.9);
      pen.put("gv-street-lamp-black", x + dx * 5.7, z + dz * 2.6);
    });
    // Welcome: the board, a coffee, and signs for everybody who comes along the avenues.
    pen.put("gv-notice-board-honey", x - 3.3, 1.2);
    towardRiver(land, x);
    pen.put("gv-cart-coffee-coral", x + 2.7, z - 4.1); pen.put("gv-cafe-menu-easel-walnut", x + 4, z - 4.9);
    if (side >= SEATS_FROM_M && side < WING_FROM_M) {
      parasolTable(pen, 1.45, 4.6, "coral"); pen.put("gv-flower-cart-rose", pen.width - 1.4, 3.1); parasolTable(pen, 1.45, pen.depth - 1.2, "mustard");
      pen.put("gv-street-library-coral", pen.width - 0.9, pen.depth - 2.7); pen.put("gv-bicycle-mustard", pen.width - 1.3, pen.depth - 0.6);
    }
    for (const dx of [-1, 1]) { pen.put("gv-signpost", x + dx * (x - 1), dx < 0 && side >= SEATS_FROM_M && side < WING_FROM_M ? z + 2.4 : z - 2.2); if (side < SEATS_FROM_M) land.offer(dx < 0 ? "gv-bush-hydrangea-blue" : "gv-bush-hibiscus-red", x + dx * (x - 0.8), z + 2.6); else if (side >= WING_FROM_M) pen.put("gv-planter-long-mixed-white", x + dx * (x - 4.4), z + 1.95); }
    if (side >= WING_FROM_M) { terrace(land, side - BED_SHARE_M); lawn(land, side - BED_SHARE_M); market(land, side - BED_SHARE_M); wishes(land, side - BED_SHARE_M); }
  },
};

/** Garlands over the stairs down to the river, or a balcony with benches where the ground ends. */
function towardRiver(land: Land, x: number): void {
  const { pen } = land, stairs = land.stairsBelow(), south = pen.depth;
  stairs.forEach((at) => pen.put("gv-bunting-poles-mixed", at, south - GARLAND_M));
  if (stairs.some((at) => Math.abs(at - x) < MIDDLE_M)) return;
  for (const dx of [-1, 1]) { pen.put("gv-bench-park-honey", x + dx * BALCONY.side, south - BALCONY.benches); pen.put("gv-hedge-low-straight-white-flowers", x + dx * BALCONY.side, south - BALCONY.hedge); }
  pen.put("gv-telescope-teal", x, south - BALCONY.telescope);
}

/** North-west: tables on a deck beside the coffee kiosk. */
function terrace(land: Land, width: number): void {
  const { pen } = land, table = (x: number, z: number, colour: string) => { pen.put(`gv-cafe-table-cloth-${colour}`, x, z); pen.put(`gv-cafe-chair-cane-${colour}`, x - 0.9, z, 1); pen.put(`gv-cafe-chair-cane-${colour}`, x + 0.9, z, 3); };
  land.hill(["deck"], width / 2, 3, width + 0.4, 5.2, 0.15);
  pen.put("gv-kiosk-teal", 1.7, 1.6); table(Math.min(2.3, width / 2), 4.2, "coral");
  if (width >= ROOMY_M) { table(width - 1.8, 2.9, "teal"); pen.put("gv-planter-square-grass-mustard", 3.6, 1.1); }
}
/** South-west: an old oak where one lies in the grass. */
function lawn(land: Land, width: number): void {
  const { pen } = land, z = pen.depth - 2.5, x = width / 2;
  land.hill(["grass", "#6fb04a"], x, z, width + 0.4, 4.8, 0.25);
  pen.put("gv-tree-oak-green", x + 0.3, z + 0.3); pen.put("gv-mushrooms", x + 1.5, z + 1.2); pen.put("gv-cat-sleeping-ginger", x - 0.8, z + 1.3);
  if (width >= ROOMY_M) { pen.put("gv-picnic-blanket-coral", x - 1.9, z + 0.9); pen.put("gv-bench-swing-teal", x - 1.8, z - 1); }
}
/** North-east: flowers to take home. */
function market(land: Land, width: number): void {
  const { pen } = land, x = pen.width - width / 2;
  land.round(["cobbles", "#a98f78"], x, 2.9, width + 0.2, 5);
  pen.put("gv-flower-cart-rose", x, 2); pen.put("gv-wheelbarrow-mustard", x - 0.6, 4);
  ["tulips-clay", "lavender-teal", "daisies-navy"].forEach((pot, i) => pen.put(`gv-small-${pot}`, x + 0.9 + i * 0.4, 3.7 + (i % 2) * 0.5));
  if (width >= ROOMY_M) { pen.put("gv-plant-shelf-honey", x + 2.4, 2.1); pen.put("gv-bird-house-coral", x - 2.3, 2.4); }
}
/** South-east: a well of wishes, a bicycle and books to borrow. */
function wishes(land: Land, width: number): void {
  const { pen } = land, x = pen.width - width / 2, z = pen.depth - 2.5;
  land.round(["cobbles", "#978ea3"], x, z, width + 0.2, 4.6);
  pen.put("gv-wishing-well-teal", x - 0.3, z); pen.put("gv-flowers-daisies-yellow", x - 0.6, z + 1.5);
  if (width >= ROOMY_M) { pen.put("gv-street-library-coral", x + 1.6, z - 0.7); pen.put("gv-bench-park-teal", x + 1.9, z + 0.9); pen.put("gv-bicycle-mustard", x - 2.3, z + 0.7); }
}
