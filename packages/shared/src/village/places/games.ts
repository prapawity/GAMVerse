import type { PlaceDesign } from "../designTypes.js";
import { doorGarden, inLine, tableWithSeats } from "../scenes.js";

/** Machines along the north wall, the most wanted first. */
const MACHINES = ["gv-dance-machine-coral", "gv-arcade-duel-mustard", "gv-claw-machine-coral", "gv-arcade-cat-teal", "gv-arcade-space-coral", "gv-capsule-machine-mustard", "gv-pinball-coral", "gv-arcade-egg-mustard", "gv-basketball-shooter-teal", "gv-jukebox-coral"];
/** Machines that people play sitting down. */
const WITH_STOOL = /arcade-(cat|space|egg)/, STOOL_Z = 1.45;
const BULBS_M = 3.1, TABLE_Z = 4.3, SOUTH_Z = 7.35, MAT_Z = 8.35;
/** From this width on a third big table fits in the middle, and more to play on both sides of the door. */
const WIDE_M = 12.1;

/** A dark violet hall full of lights: machines in the north, big game tables in the middle, board games and mini golf beside the door. */
export const GAMES: PlaceDesign = {
  id: "games", name: { en: "Game room", th: "ห้องเกม" }, kind: "place", colour: "#8a6fc4", minWidth: 9, maxWidth: 14,
  looks: [{ floor: ["carpet", "#4a3f7c"], wall: ["dots", "#6a55b0"], outside: ["siding", "#6a58a8"] }],
  draw(pen, { doorX }) {
    const w = pen.width, wide = w > WIDE_M;
    for (const { placed, x } of inLine(pen, 0, w, MACHINES, "north")) if (WITH_STOOL.test(placed.prop.asset)) pen.put("gv-bar-stool-round-coral", x, STOOL_Z, 2);
    for (let at = BULBS_M / 2; at + BULBS_M / 2 < w; at += BULBS_M) pen.hang("gv-wall-bulbs-party", at);
    pen.rug(["plush", "#2f6f73"], 2.4, TABLE_Z, 3.9, 2.7); pen.put("gv-pool-table-green", 2.4, TABLE_Z);
    pen.rug(["plush", "#a8433f"], w - 1.85, TABLE_Z, 3, 2.7); pen.put("gv-foosball-honey", w - 1.85, TABLE_Z);
    pen.rug(["plush", "#c98a2e"], 1.95, SOUTH_Z + 0.1, 3.3, 2.7); tableWithSeats(pen, "gv-board-game-table-honey", 1.95, SOUTH_Z, ["gv-cafe-chair-steel-coral", "gv-cafe-chair-steel-teal"], [1, 1, 1, 1]);
    pen.put("gv-mini-golf-coral", w - 1.8, 7.75); pen.put("gv-cafe-popcorn-cart-tomato", w - 0.8, 6.4); pen.put("gv-teddy-giant-honey", w - 2.2, 6.3);
    pen.put("gv-rug-star-mustard", doorX, 6.4); pen.put("gv-doormat-half-moon-coral", doorX, MAT_Z);
    if (wide) {
      const middle = (4.35 + w - 3.35) / 2;
      pen.rug(["plush", "#2f5f9c"], middle, TABLE_Z, 3.5, 2.7); pen.put("gv-ping-pong-teal", middle, TABLE_Z);
      pen.put("gv-chess-table-walnut", 4.75, SOUTH_Z + 0.4); pen.put("gv-pouf-knitted-coral", 4.75, SOUTH_Z - 0.75);
      pen.put("gv-racing-seat-coral", (doorX + 1 + w - 3.45) / 2, SOUTH_Z + 0.2);
    }
    pen.hang("gv-dartboard-black", 4.3, "west"); pen.hang("gv-basket-hoop-coral", 7.4, "west"); pen.hang("gv-neon-go-green", 3.6, "east"); pen.hang("gv-skate-deck-cat-coral", 5.4, "east"); pen.hang("gv-skate-deck-wave-teal", 7.6, "east");
    doorGarden(pen, doorX, [["gv-topiary-cat-green", "gv-bush-flowers-violet", "gv-bush-flowers-pink"], ["gv-bike-rack", "gv-bush-flowers-violet", "gv-bush-flowers-pink"], ["gv-flowers-tulips-mixed", "gv-flowers-lavender"]]);
  },
};
