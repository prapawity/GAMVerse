import type { FloorLook } from "../mapPen.js";
import type { GroundsDesign } from "../designTypes.js";
import { Land } from "./land.js";
import { court, COURT_M } from "./ballCourt.js";

const PAD: FloorLook = ["concrete", "#3d6fa8"], SCHOOLYARD: FloorLook = ["concrete", "#8d8f98"], TURF: FloorLook = ["grass", "#3f9a52"], WAY_M = 1.9;
/** From this much room between the court and the way there is a lawn for morning exercise; from this much in the east there is a second table. */
const BOARD_FROM_M = 2.6, CHALK_FROM_M = 3.8, LAWN_FROM_M = 5.4, WIDE_EAST_M = 11;
/** Ground for the chalk drawings: hopscotch, and a sun behind it. */
const CHALK_M = { width: 2.2, depth: 7.2 } as const;

/** Basketball, table tennis, mini golf and swings: here one takes a break from sitting. */
export const PLAY_CORNER: GroundsDesign = {
  id: "play", name: { en: "Play corner", th: "ลานเล่นกีฬา" }, minWidth: 17.5, minDepth: 9, kind: "place", colour: "#c9653f",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, courtEast = 0.2 + COURT_M, wayX = Math.max(width / 2, courtEast + 2.1), east = wayX + WAY_M / 2 + 0.3, middle = depth / 2;
    land.path(["gravel"], wayX, WAY_M, 0.8, depth - 2.2); pen.rug(["gravel"], (wayX + width - 1.6) / 2, middle + 0.4, width - 1.6 - wayX, 1.7); land.round(["gravel"], width - 1.8, middle + 0.4, 3.2, 2.4);
    court(land, 0.2 + COURT_M / 2, 0.5, depth - 0.4);
    beside(land, courtEast, wayX - WAY_M / 2);
    north(land, east, middle); south(land, east, middle + 1.4);
    // A gate where a lane passes; without one the way ends at a round place.
    if (land.wayBeyond("south", wayX, WAY_M) === null) land.round(["gravel"], wayX, depth - 2.4, 3.2, 2.8); else pen.put("gv-bunting-poles-mixed", wayX, depth - 0.4);
    land.wild(["gv-flowers-daisies-white", "gv-flowers-tulips-mixed", "gv-flowers-daisies-yellow"], Math.round((width * depth) / 36));
  },
};

/** Between the court and the way: benches for those who watch, and on wide ground a lawn. */
function beside(land: Land, west: number, east: number): void {
  const { pen } = land, middle = pen.depth / 2, benchX = west + 0.65;
  if (east - west > BOARD_FROM_M) pen.put("gv-score-board", west + 1.4, 1.5);
  for (const dz of [-1.7, 1.3]) pen.put("gv-bench-park-teal", benchX, middle + dz, 3);
  pen.put("gv-sport-bag", benchX, middle - 0.2, 3); land.offer("gv-ball-rack", west + 0.6, pen.depth - 2.2, 3); land.offer("gv-vending-drinks-teal", west + 0.65, middle + 3.95);
  if (east - west < CHALK_FROM_M) return;
  if (east - west < LAWN_FROM_M) {
    const x = east - CHALK_M.width / 2 - 0.25;
    pen.rug(SCHOOLYARD, x, middle, CHALK_M.width, CHALK_M.depth); pen.put("gv-chalk-sun", x, middle - 2.45); pen.put("gv-hopscotch", x, middle + 1);
    land.offer("gv-bike-rack", x, pen.depth - 2.2); return;
  }
  const wide = east - west - 1.9, x = east - wide / 2 - 0.2;
  land.round(TURF, x, middle, wide, pen.depth * 0.56);
  ["coral", "mustard", "teal"].forEach((colour, i) => pen.put(`gv-yoga-mat-${colour}`, x + (i - 1) * 1.05, middle + 0.9));
  land.offer("gv-yoga-basket", x - 0.9, middle - 1.4); land.offer("gv-boombox-coral", x + 0.4, middle - 1.2); land.offer("gv-tree-round-spring", x + 0.4, 2.2); land.offer("gv-bike-rack", x + 0.4, pen.depth - 0.8);
}
/** North-east: table tennis, and swings over soft sand. */
function north(land: Land, west: number, middle: number): void {
  const { pen } = land, { width } = pen, room = width - west, tables = room > WIDE_EAST_M ? 2 : 1, tableX = west + 2.4;
  for (let i = 0; i < tables; i += 1) { land.round(PAD, tableX + i * 4.7, 3.2, 5.2, 4.4); pen.put(`gv-ping-pong-${i ? "coral" : "teal"}`, tableX + i * 4.7, 3.3); }
  land.round(["sand"], width - 1.9, 3.2, 4, 4.8); pen.put("gv-swing-set-coral", width - 1.7, 2.3); pen.put("gv-toy-blocks", width - 1.6, 4.3);
  pen.put("gv-water-cooler-mint", west + 0.5, 1.2); land.offer("gv-tree-round-spring", west + 6.4, 1.8); land.offer("gv-darts-stand-honey", west + 6.3, 3.9);
  if (pen.depth > 12) land.offer("gv-bench-park-honey", tableX, middle - 1.05, 2);
}
/** South-east: mini golf, a sandbox and a tower to pull apart. */
function south(land: Land, west: number, from: number): void {
  const { pen } = land, { width, depth } = pen, z = (from + depth) / 2;
  land.round(["sand"], width - 1.8, z, 4, 4.4); land.hill(TURF, west + 2.65, z, 6.4, depth - from - 0.3, 0.2);
  pen.put("gv-mini-golf-coral", west + 2.65, z - 0.2); pen.put("gv-garden-gnome-coral", west + 0.6, z + 1.15);
  pen.put("gv-sandbox-teal", width - 1.4, z + 0.9); if (depth > 11) pen.put("gv-block-tower-giant", width - 2.2, z - 1.05);
  if (width - west > WIDE_EAST_M) { pen.put("gv-award-podium-navy", width - 4.6, z + 0.3); pen.put("gv-chess-table-honey", width - 5.6, z - 1.5); pen.put("gv-plastic-stool-sky", width - 6.6, z - 1.5, 1); pen.put("gv-plastic-stool-tomato", width - 4.6, z - 1.5, 3); }
  land.offer("gv-bush-round-spring", west + 5.4, z + 0.9); land.offer("gv-kite-chula-coral", west + 7, z - 0.9); land.offer("gv-scooter-coral", west + 7, z + 1.4);
}
