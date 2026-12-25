import type { FloorLook } from "../mapPen.js";
import type { GroundsDesign } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { Land } from "./land.js";

const PATH: FloorLook = ["gravel", "#c9a878"], WAY_M = 1.9, FURROW_M = 1.3;
/** With this much width there is a second greenhouse and a larger yard. */
const LARGE_FROM_M = 25;
/** Free width that the fruit stall beside the yard needs. */
const STALL_M = 2.9, YARD_LIFE_M = 5.4;
/** What grows on the field from north to south: the tall plants stand behind. Metres are the width of a plant and the depth of its row. */
const NORTH_ROWS = [{ plant: "gv-flowers-sunflowers", step: 1.6, depth: 0.8 }, { plant: "gv-tall-grass-gold", step: 1.75, depth: 1.15 }, { plant: "gv-seedling-tray", step: 1.35, depth: 0.95 }, { plant: "gv-flowers-marigolds-yellow", step: 1.7, depth: 1 }, { plant: "gv-bush-berries-red", step: 1.95, depth: 1.1 }] as const;
const SOUTH_ROWS = [{ plant: "gv-vegetable-bed-honey", step: 2.5, depth: 1.45 }, { plant: "gv-pumpkin-patch", step: 1.9, depth: 1.3 }, { plant: "gv-seedling-tray", step: 1.35, depth: 0.85 }, { plant: "gv-flowers-marigolds-orange", step: 1.75, depth: 0.85 }, { plant: "gv-flowers-lavender", step: 1.75, depth: 0.8 }] as const;

/** A field with a scarecrow, a greenhouse, a yard with hens and a stall that sells it all. */
export const VEGETABLE_FARM: GroundsDesign = {
  id: "farm", name: { en: "Vegetable garden", th: "สวนผัก" }, minWidth: 16, minDepth: 9, kind: "place", colour: "#7a9a3a",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, large = width >= LARGE_FROM_M, x = width / 2 + 0.4, z = depth / 2, fieldW = x - WAY_M / 2 - 0.5, fieldX = 0.2 + fieldW / 2;
    land.round(["soil"], fieldX, z, fieldW, depth - 0.8); pen.rug(["soil"], fieldX, z, fieldW - 1.4, depth * 0.62);
    pen.rug(PATH, x, z, WAY_M, depth); pen.rug(PATH, fieldX, z, 2 * fieldX, FURROW_M); pen.rug(PATH, (x + width) / 2, z, width - x, WAY_M); land.round(PATH, x, z, 4.2, 3.8);
    rows(pen, NORTH_ROWS, fieldX, 1.1, z - FURROW_M / 2, fieldW, depth); rows(pen, SOUTH_ROWS, fieldX, z + FURROW_M / 2 + 0.75, depth - 0.4, fieldW, depth);
    pen.put("gv-scarecrow-coral", fieldX, z - 0.2); pen.put("gv-well", x, z - 0.2); pen.put("gv-watering-can-coral", x - 1.6, z + 0.9); pen.put("gv-beehive", 0.9, 1.2);
    // The greenhouse with the potting place beside it.
    const east = x + WAY_M / 2 + 0.4, patioD = z - WAY_M / 2 - 0.4;
    land.round(["slabs", "#c3b08c"], (east + width) / 2 - 0.1, patioD / 2 + 0.5, width - east, patioD);
    pen.put("gv-greenhouse-white", width - 2.1, 1.9); if (large) pen.put("gv-greenhouse-teal", width - 5.8, 1.9);
    pen.put("gv-plant-shelf-honey", east + 1.2, 1.4); pen.put("gv-seedling-tray", width - 2.8, 3.6); pen.put("gv-seedling-tray", width - 1.4, 3.6); pen.put("gv-watering-can-teal", east + 2.8, 2.5);
    if (patioD > 3.6) pen.put("gv-wheelbarrow-coral", east + 1.4, patioD - 0.6); pen.put("gv-bench-park-honey", width - 2.1, patioD + 0.1);
    if (large) { land.offer("gv-workbench-honey", east + 3.8, 1.4); if (patioD > 4) { pen.put("gv-picnic-table-honey", width - 6.4, patioD - 0.5); pen.put("gv-picnic-bench-honey", width - 6.4, patioD + 0.4, 2); } }
    // Hens live in the south-east, and the stall sells what grew here.
    const columns = large ? 3 : 2, yardW = columns * 2 + 1, yardX = width - 0.5 - yardW, yardZ = z + WAY_M / 2 + 0.4;
    land.round(["sand", "#d8ac62"], yardX + yardW / 2, yardZ + 1.6, yardW + 0.8, 4.4);
    land.fence("rail", yardX, yardZ, columns, 1, 0, "honey");
    pen.put("gv-dog-house-coral", yardX + yardW - 1.4, yardZ + 1.2); pen.put("gv-hen-chicks", yardX + 1.3, yardZ + 0.9); pen.put("gv-duck-white", yardX + 2.6, yardZ + 0.75, 1); pen.put("gv-pet-bowls-coral", yardX + 3, yardZ + 1.7); if (large) pen.put("gv-hen-chicks", yardX + 4, yardZ + 0.9, 3);
    const stallX = (east + yardX) / 2 - 0.1; if (yardX - east > STALL_M) { pen.put("gv-cart-fruit-mint", stallX, depth - 2.2); pen.put("gv-pumpkin-patch", stallX - 0.2, depth - 0.8); } else land.offer("gv-garden-gnome-coral", stallX - 0.2, depth - 1.6);
    if (yardX - east > YARD_LIFE_M) { pen.put("gv-hen-chicks", stallX - 1.9, depth - 3.6); pen.put("gv-log-basket-honey", stallX + 1.9, depth - 2.4); }
    if (depth - yardZ > 5) { pen.put("gv-bush-berries-red", width - 1.4, depth - 0.8); pen.put("gv-bush-berries-blue", width - 3.4, depth - 0.8); pen.put("gv-bird-bath", width - 5.2, depth - 1); if (yardX - east <= STALL_M) land.offer("gv-cart-fruit-mint", width - 1.6, depth - 2.2); }
    pen.put("gv-cat-sitting-ginger", x + 1.5, z + 1.3);
    land.wild(["gv-flowers-daisies-white", "gv-flowers-meadow", "gv-tall-grass-green"], Math.round(width * depth / 26));
  },
};
/** Rows of plants from `from` to `to`, as wide as the round field is there. */
function rows(pen: RoomPen, kinds: readonly { plant: string; step: number; depth: number }[], x: number, from: number, to: number, width: number, depth: number): void {
  let z = from;
  for (const { plant, step, depth: rowDepth } of kinds) {
    if (z + rowDepth * 0.4 > to) return;
    const away = Math.abs(2 * (z - depth / 2) / (depth - 0.8)), reach = Math.max(width * Math.sqrt(Math.max(0, 1 - away ** 2)), away < 0.62 ? width - 1.4 : 0), count = Math.max(1, Math.floor((reach + 0.2) / step));
    for (let i = 0; i < count; i += 1) pen.put(plant, x + (i - (count - 1) / 2) * step, z);
    z += rowDepth;
  }
}
