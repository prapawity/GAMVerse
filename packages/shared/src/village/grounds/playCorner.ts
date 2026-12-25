import type { FloorLook } from "../mapPen.js";
import type { GroundsDesign } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { Land } from "./land.js";

const COURT: FloorLook = ["concrete", "#c9653f"], KEY: FloorLook = ["concrete", "#2f7f8f"], CHALK: FloorLook = ["concrete", "#f3e6cf"], PAD: FloorLook = ["concrete", "#3d6fa8"], TURF: FloorLook = ["grass", "#3f9a52"];
const LINE_M = 0.14, COURT_M = 8.4, NORTH_M = 0.9, WAY_M = 1.9;

/** Basketball, table tennis, mini golf and swings: here one takes a break from sitting. */
export const PLAY_CORNER: GroundsDesign = {
  id: "play", name: { en: "Play corner", th: "ลานเล่นกีฬา" }, minWidth: 17.5, minDepth: 9, kind: "place", colour: "#c9653f",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, courtW = Math.min(COURT_M, width * 0.42), wayX = Math.max(width / 2, courtW + 1.9), east = wayX + WAY_M / 2 + 0.3, eastW = width - east, middle = depth / 2;
    pen.rug(["gravel"], wayX, middle, WAY_M, depth); pen.rug(["gravel"], (wayX + width) / 2, middle + 0.4, width - wayX, 1.7);
    court(land, 0.5 + courtW / 2, courtW, depth - 0.6);
    for (const z of [middle - 1.6, middle + 1]) pen.put("gv-bench-park-teal", courtW + 1, z, 3);
    pen.put("gv-street-lamp-green", 0.7, depth - 0.7); pen.put("gv-street-lamp-green", courtW + 0.4, depth - 0.8); pen.put("gv-exercise-ball-mustard", courtW * 0.32, depth * 0.66); pen.put("gv-exercise-ball-mustard", courtW * 0.7, 2.2);
    // On a wide piece of ground there is a lawn for morning exercise between the court and the path.
    const lawnX = (courtW + 1.5 + wayX - WAY_M / 2) / 2;
    if (wayX - courtW > 5) {
      land.round(TURF, lawnX, middle + 0.4, wayX - courtW - 2.8, depth * 0.62);
      ["coral", "mustard", "teal"].forEach((colour, i) => pen.put(`gv-yoga-mat-${colour}`, lawnX + (i - 1) * 1.05, middle + 0.9));
      pen.put("gv-yoga-basket", lawnX - 0.9, middle - 1.4); pen.put("gv-boombox-coral", lawnX + 0.4, middle - 1.2); pen.put("gv-tree-round-spring", lawnX, 2.4); pen.put("gv-vending-drinks-teal", lawnX + 1, depth - 0.9); pen.put("gv-bike-rack", lawnX - 0.9, depth - 0.7);
    }
    // Table tennis and swings in the north-east.
    const tables = eastW > 11 ? 2 : 1, tableX = east + 2.6;
    for (let i = 0; i < tables; i += 1) { land.round(PAD, tableX + i * 4.7, 3.2, 5.2, 4.4); pen.put(`gv-ping-pong-${i ? "coral" : "teal"}`, tableX + i * 4.7, 3.3); }
    land.round(["sand"], width - 1.9, 3.2, 4, 4.8); pen.put("gv-swing-set-coral", width - 1.7, 2.3); pen.put("gv-water-cooler-mint", east + 0.5, 1.2);
    pen.put("gv-toy-blocks", width - 1.6, 4.3);
    // Mini golf, a sandbox and a tower to pull apart in the south-east.
    const golfZ = middle + 1.4 + (depth - middle - 1.4) / 2;
    land.round(["sand"], width - 1.8, golfZ, 4, 4.4); land.hill(TURF, east + 2.9, golfZ, 6.4, depth - middle - 1.7, 0.2);
    pen.put("gv-mini-golf-coral", east + 2.9, golfZ - 0.2); pen.put("gv-garden-gnome-coral", east + 0.8, golfZ + 0.7);
    pen.put("gv-sandbox-teal", width - 1.4, golfZ + 0.4); if (depth > 11) pen.put("gv-block-tower-giant", width - 2.2, golfZ - 1.6);
    pen.put("gv-bunting-poles-mixed", wayX, depth - 0.4);
    if (eastW > 11) { pen.put("gv-award-podium-navy", width - 4.6, golfZ + 0.3); pen.put("gv-chess-table-honey", width - 5.6, golfZ - 1.5); pen.put("gv-plastic-stool-sky", width - 6.6, golfZ - 1.5, 1); pen.put("gv-plastic-stool-tomato", width - 4.6, golfZ - 1.5, 3); }
    // What small ground can do without.
    land.offer("gv-bush-round-spring", east + 5.4, golfZ + 0.9); land.offer("gv-kite-chula-coral", east + 7, golfZ - 0.9); land.offer("gv-scooter-coral", east + 7, golfZ + 1.4);
    if (depth > 12) land.offer("gv-bench-park-honey", tableX, middle - 1.05, 2);
    land.offer("gv-tree-round-spring", east + 6.4, 1.8); land.offer("gv-darts-stand-honey", east + 6.3, 3.9); land.offer("gv-vending-drinks-teal", wayX - WAY_M / 2 - 0.8, 1.3); land.offer("gv-bike-rack", wayX - WAY_M / 2 - 1, depth - 2.1);
    land.wild(["gv-flowers-daisies-white", "gv-flowers-tulips-mixed", "gv-flowers-daisies-yellow"], Math.round(width * depth / 40));
  },
};
/** Half a basketball court with a round end. */
function court(land: Land, x: number, width: number, south: number): void {
  const { pen } = land, radius = width * 0.32, straight = south - radius - NORTH_M, outline = (look: FloorLook, inset: number) => { pen.rug(look, x, NORTH_M + straight / 2, width - 2 * inset, straight - inset); land.round(look, x, NORTH_M + straight, width - 2 * inset, 2 * (radius - inset)); };
  outline(CHALK, 0); outline(COURT, LINE_M);
  const arc = (south - NORTH_M) * 0.74; land.round(CHALK, x, NORTH_M + 0.3 + arc / 2, width * 0.82, arc); land.round(COURT, x, NORTH_M + 0.3 + arc / 2, width * 0.82 - 2 * LINE_M, arc - 2 * LINE_M);
  land.round(CHALK, x, NORTH_M + arc * 0.62, 3, 2.8); land.round(KEY, x, NORTH_M + arc * 0.62, 3 - 2 * LINE_M, 2.8 - 2 * LINE_M);
  hoop(pen, x, NORTH_M + 0.5);
}
function hoop(pen: RoomPen, x: number, z: number): void { pen.put("gv-column-wood-dark", x, z + 0.4); pen.put("gv-basket-hoop-coral", x, z + 0.6); }
