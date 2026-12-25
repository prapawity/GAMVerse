import type { GroundsDesign } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { Land } from "./land.js";
import { PARASOL_TABLE_M, parasolTable } from "./seats.js";

const WAY_M = 2.6, CART_STEP_M = 2.75, TABLE_STEP_M = 4.2, TABLE_ROWS_M = 3.7, STOOL_M = 0.98, STOOL_STEP_M = 1.05;
/** Deep ground has room for a row of fruit tables between the carts and the long tables. */
const FRUIT_FROM_M = 14, FRUIT_STEP_M = 3.1, FRUIT_M = 4.85;
/** The lights hang behind the tables, so that nothing stands between the two rows. */
const LIGHTS_BACK_M = 1.75;
const WEST_CARTS = ["gv-cart-noodles-tomato", "gv-cart-street-food-mustard", "gv-juice-stand-mint", "gv-cafe-popcorn-cart-navy"] as const;
const EAST_CARTS = ["gv-cart-fruit-sky", "gv-cart-coffee-coral", "gv-cart-street-food-teal", "gv-cafe-ice-cream-freezer-rose"] as const;
const MEALS = [["noodle-soup", "drink-juice-orange", "pad-thai", "drink-water-jug"], ["som-tam", "grilled-pork", "drink-iced-thai-tea", "basil-rice"], ["tom-yum", "drink-coconut", "mango-sticky-rice"], ["dim-sum", "drink-tea-bag-butterfly-pea", "ramen", "coconut-pancakes"]] as const;
const STOOLS = ["tomato", "sky", "mustard", "mint", "rose"] as const, FRUIT = [["durian", "watermelon"], ["fruit-bowl", "salad"], ["watermelon", "bread-basket"], ["fruit-bowl", "durian"]] as const;

/** Carts in a half circle and long tables under strings of light: here one eats together. */
export const FOOD_MARKET: GroundsDesign = {
  id: "market", name: { en: "Food market", th: "ตลาดอาหาร" }, minWidth: 16, minDepth: 11, kind: "place", colour: "#d9603f",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, x = width / 2, z = depth / 2, tablesZ = depth - 6.1;
    land.path(["paving", "#c98a5c"], x, WAY_M, 0, depth); pen.rug(["paving", "#c98a5c"], x, z + 0.8, width, WAY_M);
    land.round(["paving", "#c98a5c"], x, z + 0.2, width - 0.4, depth - 0.6); land.round(["paving", "#c98a5c"], x, 2.6, width - 1.6, 4.8);
    land.round(["slabs", "#e0c08f"], x, depth - 4.2, width * 0.88, 7.6);
    carts(pen, x);
    const half = x - WAY_M / 2, columns = Math.max(1, Math.min(2, Math.floor(half / TABLE_STEP_M))), rest = half - columns * TABLE_STEP_M;
    for (const side of [-1, 1]) {
      for (let column = 0; column < columns; column += 1) {
        const tableX = x + side * (WAY_M / 2 + 1.9 + column * TABLE_STEP_M), number = column * 2 + (side > 0 ? 1 : 0);
        table(pen, tableX, tablesZ, number); table(pen, tableX, tablesZ + TABLE_ROWS_M, number + 2);
        pen.put("gv-string-lights-warm", tableX, tablesZ - LIGHTS_BACK_M);
      }
      // Beside the long tables: small ones for two, in the shade.
      if (rest > PARASOL_TABLE_M.width) { const restX = x + side * (x - PARASOL_TABLE_M.width / 2 - 0.15); parasolTable(pen, restX, tablesZ + 0.6, side < 0 ? "coral" : "teal"); parasolTable(pen, restX, tablesZ + TABLE_ROWS_M, side < 0 ? "mustard" : "coral"); }
    }
    if (depth >= FRUIT_FROM_M) for (const side of [-1, 1]) for (let i = 0; 1.4 + i * FRUIT_STEP_M < half - 1; i += 1) {
      const top = pen.put(`gv-street-table-${STOOLS[(i + (side > 0 ? 2 : 0)) % 4 === 3 ? 0 : (i + (side > 0 ? 2 : 0)) % 4]!}`, x + side * (WAY_M / 2 + 1.4 + i * FRUIT_STEP_M), FRUIT_M + i * 0.12);
      FRUIT[(i + (side > 0 ? 2 : 0)) % FRUIT.length]!.forEach((food, k) => pen.on(top, `gv-food-${food}`, (k - 0.5) * 0.66));
    }
    // At the way in from the lane, and in the corners.
    // A gate where a lane passes, otherwise a seat with a view over the terrace.
    if (land.wayBeyond("south", x, WAY_M) !== null) pen.put("gv-bunting-poles-mixed", x, depth - 0.4); else { pen.put("gv-bench-park-honey", x, depth - 1.05); pen.put("gv-hedge-low-straight-white-flowers", x, depth - 0.3); }
    pen.put("gv-cafe-menu-easel-honey", x - WAY_M / 2 - 0.2, 3.5); land.offer("gv-recycling-station-honey", x + WAY_M / 2 + 0.7, 3.6);
    for (const side of [-1, 1]) { if (rest > PARASOL_TABLE_M.width) pen.put(side < 0 ? "gv-bush-hibiscus-red" : "gv-bush-flowers-yellow", x + side * (x - 1.1), depth - 0.65); pen.put("gv-flowers-marigolds-orange", x + side * (x - (rest > PARASOL_TABLE_M.width ? 2.8 : 1)), depth - 0.5); }
    pen.put("gv-cat-sitting-calico", x - 2.6, 3.7); pen.put("gv-bottle-crate-tomato", x + 2.9, 3.6); pen.put("gv-bottle-crate-teal", x + 3.6, 3.7);
    land.wild(["gv-flowers-marigolds-yellow", "gv-flowers-daisies-white"], 8);
  },
};

/** The carts stand on both sides of the way in, the outer ones a little nearer to the tables. */
function carts(pen: RoomPen, x: number): void {
  const count = Math.min(WEST_CARTS.length, Math.floor((x - WAY_M / 2 - 0.4) / CART_STEP_M));
  for (let i = 0; i < count; i += 1) { const dx = WAY_M / 2 + 1.35 + i * CART_STEP_M, z = 2 + 0.2 * i * i; pen.put(WEST_CARTS[i]!, x - dx, z); pen.put(EAST_CARTS[i]!, x + dx, z); }
}
/** A long table with six stools and dinner on it. */
function table(pen: RoomPen, x: number, z: number, number: number): void {
  const top = pen.put("gv-cafe-table-long-honey", x, z), meal = MEALS[number % MEALS.length]!;
  meal.forEach((dish, i) => pen.on(top, dish.startsWith("drink") ? `gv-${dish}` : `gv-food-${dish}`, (i - (meal.length - 1) / 2) * 0.76, i % 2 ? 0.16 : -0.14));
  for (let i = -1; i <= 1; i += 1) for (const side of [-1, 1]) pen.put(`gv-plastic-stool-${STOOLS[(number + i + 1 + (side > 0 ? 2 : 0)) % STOOLS.length]!}`, x + i * STOOL_STEP_M, z + side * STOOL_M, side < 0 ? 0 : 2);
}
