import type { FloorLook } from "../mapPen.js";
import type { GroundsDesign } from "../designTypes.js";
import { Land } from "./land.js";

const PATH: FloorLook = ["gravel", "#c9a878"], PATIO: FloorLook = ["slabs", "#c3b08c"], WAY_M = 1.8;
/** Beds are long or short; paths of this width run between them. */
const BED = { long: 3, short: 2.25, deep: 1.5 } as const, BED_PATH_M = 1.05, FIELD_WEST_M = 0.6, FIELD_NORTH_M = 0.9;
const FIELD_M = BED.long + BED_PATH_M + BED.short;
/** What grows in each row of beds from north to south: the tall plants stand behind. Long and short beds take turns, and no two beds are alike. */
const ROWS = [["long-corn", "tomatoes"], ["dug", "long-cabbages"], ["long-sprouts", "pumpkins"], ["strawberries", "long-carrots"], ["long-lettuces", "aubergines"]] as const;
const SPROUTS_ROW = 2;
/** With this much width there is a second greenhouse, a table to eat the harvest at and a larger yard. */
const LARGE_FROM_M = 21, STALL_M = 2.6, FRUIT_M = 5.2;

/** Beds in rows with a scarecrow, a place to pot plants, a greenhouse, a hen house and a stall. */
export const VEGETABLE_FARM: GroundsDesign = {
  id: "farm", name: { en: "Vegetable garden", th: "สวนผัก" }, minWidth: 16, minDepth: 9, kind: "place", colour: "#7a9a3a",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, way = FIELD_WEST_M + FIELD_M + 0.45 + WAY_M / 2, middle = depth * 0.49, east = way + WAY_M / 2;
    beds(land);
    land.path(PATH, way, WAY_M, 0.6, depth - 0.4); land.round(PATH, way + 0.3, middle, 4, 3.4); pen.rug(PATH, (way + width - 2) / 2, middle, width - 2 - way, WAY_M - 0.2);
    pen.put("gv-well", way + 0.4, middle - 0.3);
    potting(land, east + 0.4, middle - WAY_M / 2 - 0.1);
    hens(land, east + 0.4, middle + WAY_M / 2 + 0.4);
    pen.put("gv-bench-park-honey", width - 1.2, middle - 0.45, 3);
    land.wild(["gv-flowers-daisies-white", "gv-flowers-meadow", "gv-tall-grass-green"], Math.round((width * depth) / 30));
  },
};

function beds(land: Land): void {
  const { pen } = land, pitch = BED.deep + BED_PATH_M, rows = Math.min(ROWS.length, Math.floor((pen.depth - FIELD_NORTH_M + BED_PATH_M - 0.2) / pitch)), deep = rows * pitch - BED_PATH_M, from = FIELD_NORTH_M + Math.max(0, (pen.depth - 0.4 - FIELD_NORTH_M - deep) / 2);
  pen.rug(PATH, FIELD_WEST_M + FIELD_M / 2 + 0.2, from + deep / 2, FIELD_M + 1.2, deep + 0.9);
  ROWS.slice(0, rows).forEach((crops, row) => {
    const z = from + BED.deep / 2 + row * pitch;
    let west = FIELD_WEST_M;
    for (const crop of crops) {
      const wide = crop.startsWith("long") ? BED.long : BED.short;
      pen.put(`gv-crop-bed-${crop}`, west + wide / 2, z);
      west += wide + BED_PATH_M;
    }
    // He watches over the youngest plants, in front of the bed that is still being dug.
    if (row === SPROUTS_ROW) pen.put("gv-scarecrow-coral", FIELD_WEST_M + BED.short / 2, z - BED.deep / 2 - BED_PATH_M / 2);
    if (row > 0) pen.put(["gv-rabbit-brown", "gv-watering-can-coral", "gv-hen-chicks", "gv-watering-can-teal"][row - 1]!, FIELD_WEST_M + 1.1 + ((row * 1.9) % 4.4), z - BED.deep / 2 - BED_PATH_M / 2 + 0.05);
  });
}
/** North-east: greenhouse, potting table, sacks, crates and rain water, and somebody who sleeps there. */
function potting(land: Land, west: number, south: number): void {
  const { pen } = land, { width } = pen, large = width >= LARGE_FROM_M, glass = width - 1.9;
  land.round(PATIO, (west + width) / 2 - 0.1, south * 0.52, width - west - 0.2, south + 0.3); pen.rug(PATIO, (west + width) / 2 - 0.1, south * 0.45, width - west - 1.6, south * 0.86);
  pen.put("gv-greenhouse-white", glass, 1.6); if (large) pen.put("gv-greenhouse-teal", glass - 3.5, 1.6);
  const free = glass - (large ? 5.2 : 1.7);
  pen.put("gv-potting-table", west + 1.3, 1.1); if (free - west > 5) pen.put("gv-plant-shelf-honey", west + 3.7, 1.2);
  land.offer("gv-rain-barrel", free - 0.55, 1.3); land.offer("gv-soil-sacks", west + 0.9, 2.4); land.offer("gv-cat-sleeping-ginger", west + 2.4, 2.5);
  if (south > 4) land.offer("gv-harvest-crates", width - 1.4, 3.4);
  land.offer("gv-wheelbarrow-coral", width - 3.5, 3.5);
  if (large && south > 4.4) { const x = width - 7.2, table = pen.put("gv-picnic-table-honey", x, south - 0.9); ["salad", "bread-basket", "fruit-bowl"].forEach((food, i) => pen.on(table, `gv-food-${food}`, (i - 1) * 0.7)); pen.put("gv-picnic-bench-honey", x, south - 1.72); pen.put("gv-picnic-bench-honey", x, south - 0.08, 2); }
}
/** South-east: a yard with a hen house, and the stall that sells what grew here. */
function hens(land: Land, west: number, north: number): void {
  const { pen } = land, { width, depth } = pen, columns = width >= LARGE_FROM_M ? 3 : 2, rows = depth - north > 5.8 ? 2 : 1, wide = columns * 2 + 1, x = width - 0.4 - wide, deep = rows * 2 + 1;
  pen.rug(["sand", "#d8ac62"], x + wide / 2, north + deep / 2, wide - 0.2, deep - 0.2); land.fence("rail", x, north, columns, rows, 0, "honey");
  pen.put("gv-hen-house-red", x + wide - 1.62, north + 1.15); pen.put("gv-hen-chicks", x + 1.3, north + 0.9); land.offer("gv-pet-bowls-coral", x + wide - 3.2, north + 1.5);
  if (rows > 1) { land.offer("gv-hen-chicks", x + wide - 1.6, north + 2.9, 3); land.offer("gv-duck-white", x + 2.4, north + 2.5, 1); land.offer("gv-pumpkin-patch", x + wide - 3.7, north + 3.4); }
  if (x - west > STALL_M) { const fruit = x - west > FRUIT_M, stall = fruit ? x - 1.6 : (west + x) / 2; pen.put("gv-cart-fruit-mint", stall, north + 1.5); land.offer("gv-harvest-crates", stall, north + 2.9); land.offer("gv-beehive", stall - 0.4, depth - 1.6); land.offer("gv-flowers-sunflowers", stall, depth - 0.5); }
  if (x - west > FRUIT_M) { pen.put("gv-tree-fruit-red", west + 1, north + 2.3); land.offer("gv-picking-ladder", west + 2.4, north + 2.7); land.offer("gv-tree-fruit-orange", west + 0.8, depth - 0.7); land.offer("gv-harvest-crates", west + 2.6, depth - 0.8); }
  if (x - west <= STALL_M) land.offer("gv-garden-gnome-coral", (west + x) / 2, north + deep + 0.5);
  if (depth - north - deep > 1) for (let at = x + 0.9; at < width - 0.8; at += 1.75) land.offer(Math.round(at) % 2 ? "gv-bush-berries-red" : "gv-bush-berries-blue", at, depth - 0.65);
}
