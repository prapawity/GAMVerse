import type { FloorLook } from "../mapPen.js";
import type { GroundsDesign } from "../designTypes.js";
import { Land } from "./land.js";
import { parasolTable } from "./seats.js";

const WET: FloorLook = ["sand", "#c99f5c"], SEA: FloorLook = ["water", "#2fb0c4"], BOARDS: FloorLook = ["deck", "#a8693a"], WAY_M = 1.8;
const SHADE = ["coral", "navy"] as const;
const TOWELS = ["coral", "teal", "mustard", "navy", "rose"] as const;

/** Sand, warm water and palms: a holiday between two meetings. */
export const BEACH_CORNER: GroundsDesign = {
  id: "beach", name: { en: "Little beach", th: "ชายหาดน้อย" }, minWidth: 17.5, minDepth: 11, kind: "place", colour: "#e2be74",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, seaW = width * 0.56, seaD = depth * 0.6, seaX = width * 0.66, seaZ = depth * 0.39, west = seaX - seaW / 2, shore = seaZ + seaD / 2;
    land.round(["sand"], width / 2, depth / 2, width - 0.4, depth - 0.4); land.round(["sand"], width * 0.28, depth * 0.55, width * 0.54, depth * 0.86);
    land.round(WET, seaX, seaZ + 0.2, seaW + 1.3, seaD + 1.3); land.round(SEA, seaX, seaZ, seaW, seaD);
    // A walk of boards leads from the lane to a jetty over the water.
    const wayX = west - 1.3, jettyM = seaW * 0.42, endX = wayX + WAY_M / 2 + jettyM + 1.3;
    land.path(BOARDS, wayX, WAY_M, 0.6, depth - 1); pen.rug(BOARDS, wayX + WAY_M / 2 + jettyM / 2, seaZ, jettyM, 1.5); land.round(BOARDS, endX, seaZ, 3.8, 3.8);
    pen.put("gv-deck-chair-coral", endX - 0.8, seaZ - 0.6); pen.put("gv-deck-chair-teal", endX + 0.8, seaZ - 0.6);
    pen.put("gv-rubber-duck-giant-yellow", seaX + seaW * 0.3, seaZ - seaD * 0.12); pen.put("gv-duck-white", seaX + seaW * 0.18, seaZ + seaD * 0.28, 3); pen.put("gv-duck-yellow", seaX + seaW * 0.25, seaZ + seaD * 0.26, 3);
    pen.put("gv-rocks-big", seaX + seaW * 0.32, shore - seaD * 0.1); pen.put("gv-reeds", seaX + seaW * 0.44, seaZ + seaD * 0.18); pen.put("gv-rocks-small", seaX + seaW * 0.2, shore + 0.1);
    // Chairs in the sun along the south.
    const sunZ = (shore + depth) / 2 + 0.3, from = wayX + 1.9, chairs = Math.floor((width - 1.6 - from) / 1.7);
    for (let i = 0; i < chairs; i += 1) if (i % 3 === 2 && i < chairs - 1) { pen.put("gv-side-table-basket-honey", from + i * 1.7 - 0.1, sunZ + 0.1); pen.put(`gv-garden-parasol-${SHADE[Math.floor(i / 3) % 2]!}`, from + i * 1.7 - 0.1, sunZ - 0.75); } else pen.put(`gv-deck-chair-${TOWELS[i % 5]!}`, from + i * 1.7, sunZ);
    // The beach bar and the places to play in the west.
    const bar = wayX - WAY_M / 2, middle = bar / 2;
    pen.put("gv-juice-stand-coral", bar - 1.4, 2.4); pen.put("gv-surfboard-stripes-mustard", bar - 2.8, 1.8); pen.put("gv-surfboard-flowers-teal", bar - 3.5, 1.7);
    parasolTable(pen, Math.max(1.6, middle - 0.8), depth * 0.44, "coral"); pen.put("gv-hammock-teal", Math.max(1.7, middle - 1), depth * 0.73);
    land.offer("gv-sand-pagoda", bar - 1.2, depth * 0.59); pen.put("gv-message-bottle-sea", bar - 1.2, depth - 1.7);
    if (bar > 7.5) { parasolTable(pen, middle + 2.1, depth * 0.36, "teal"); pen.put("gv-picnic-blanket-coral", middle - 0.3, depth * 0.86); land.offer("gv-treasure-chest-walnut", middle + 1, depth * 0.62); }
    land.offer("gv-sport-ball-beach", bar - 0.7, depth * 0.72);
    land.offer("gv-dog-standing-golden", bar - 0.9, depth * 0.47, 1); land.offer("gv-tree-coconut-green", 1.7, depth * 0.27); pen.put("gv-tree-coconut-spring", width - 1.8, depth - 0.9); pen.put("gv-tree-palm-green", width - 1.2, 2.3); pen.put("gv-tree-banana", 1.3, depth - 0.8);
    land.wild(["gv-flowers-daisies-yellow", "gv-tall-grass-spring", "gv-flowers-daisies-white"], 10);
  },
};
