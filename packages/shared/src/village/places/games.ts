import type { PlaceDesign } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { doorGarden, entrance, inLine, tableWithSeats } from "../scenes.js";

/** Machines that people play sitting down. */
const WITH_STOOL = /arcade-(cat|space|egg)/, STOOL_Z = 1.45;
const BULBS_M = 3.1, TABLE_Z = 4.3, SOUTH_Z = 7.35;
/** From this width on a third big table fits in the middle, and more to play on both sides of the door. */
const WIDE_M = 12.1;

/** Machines along the north wall, the most wanted first. */
function machines(pen: RoomPen, names: readonly string[], stool: string): void {
  for (const { placed, x } of inLine(pen, 0, pen.width, names, "north")) if (WITH_STOOL.test(placed.prop.asset)) pen.put(stool, x, STOOL_Z, 2);
}
/** A game on its own piece of carpet. */
function onCarpet(pen: RoomPen, asset: string, colour: string, x: number, z: number, width: number): void { pen.rug(["plush", colour], x, z, width, 2.7); pen.put(asset, x, z); }

/** A dark violet hall full of lights: machines in the north, big game tables in the middle, board games and mini golf beside the door. */
function arcade(pen: RoomPen, doorX: number): void {
  const w = pen.width;
  machines(pen, ["gv-dance-machine-coral", "gv-arcade-duel-mustard", "gv-claw-machine-coral", "gv-arcade-cat-teal", "gv-arcade-space-coral", "gv-capsule-machine-mustard", "gv-pinball-coral", "gv-arcade-egg-mustard", "gv-basketball-shooter-teal", "gv-jukebox-coral"], "gv-bar-stool-round-coral");
  for (let at = BULBS_M / 2; at + BULBS_M / 2 < w; at += BULBS_M) pen.hang("gv-wall-bulbs-party", at);
  onCarpet(pen, "gv-pool-table-green", "#2f6f73", 2.4, TABLE_Z, 3.9); onCarpet(pen, "gv-foosball-honey", "#a8433f", w - 1.85, TABLE_Z, 3);
  pen.rug(["plush", "#c98a2e"], 1.95, SOUTH_Z + 0.1, 3.3, 2.7); tableWithSeats(pen, "gv-board-game-table-honey", 1.95, SOUTH_Z, ["gv-cafe-chair-steel-coral", "gv-cafe-chair-steel-teal"], [1, 1, 0, 1]);
  pen.put("gv-mini-golf-coral", w - 1.8, 7.75); pen.put("gv-cafe-popcorn-cart-tomato", w - 0.8, 6.4); pen.put("gv-teddy-giant-honey", w - 2.2, 6.3);
  pen.put("gv-rug-star-mustard", doorX, 6.4);
  if (w > WIDE_M) {
    onCarpet(pen, "gv-ping-pong-teal", "#2f5f9c", (4.35 + w - 3.35) / 2, TABLE_Z, 3.5);
    pen.put("gv-chess-table-walnut", 4.75, SOUTH_Z + 0.4); pen.put("gv-pouf-knitted-coral", 4.75, SOUTH_Z - 0.75);
    pen.put("gv-racing-seat-coral", (doorX + 1 + w - 3.45) / 2, SOUTH_Z + 0.2);
  }
  pen.hang("gv-dartboard-black", 4.3, "west"); pen.hang("gv-basket-hoop-coral", 7.4, "west"); pen.hang("gv-neon-go-green", 3.6, "east"); pen.hang("gv-skate-deck-cat-coral", 5.4, "east"); pen.hang("gv-skate-deck-wave-teal", 7.6, "east");
}

/** The club: green wood and warm light. People play cards and darts, sing, and sit before the big screen. */
function club(pen: RoomPen, doorX: number): void {
  const w = pen.width;
  machines(pen, ["gv-karaoke-plum", "gv-jukebox-honey", "gv-darts-stand-walnut", "gv-display-cabinet-walnut", "gv-capsule-machine-coral", "gv-arcade-cat-mustard", "gv-pinball-teal", "gv-vending-drinks-tomato", "gv-claw-machine-teal"], "gv-bar-stool-round-mustard");
  for (let at = 1.6; at + 1.5 < w; at += 3.4) pen.hang("gv-wall-lanterns-red", at);
  for (const [x, z, felt] of [[2, TABLE_Z, "green"], [w - 2, SOUTH_Z, "red"]] as const) { pen.rug(["plush", "#b5832f"], x, z, 3.5, 3.1, { shape: "round" }); tableWithSeats(pen, `gv-card-table-${felt}`, x, z, ["gv-cafe-chair-ladder-coral", "gv-cafe-chair-ladder-mustard"], [1, 1, 1, 1]); }
  pen.rug(["plush", "#7d2f38"], w - 1.75, 4.05, 3.3, 2.7); pen.put("gv-game-tv-walnut", w - 1.75, 3.15);
  for (const [dx, colour] of [[-0.75, "teal"], [0.65, "mustard"]] as const) pen.put(`gv-beanbag-${colour}`, w - 1.75 + dx, 4.85, 2);
  tableWithSeats(pen, "gv-chess-table-walnut", 1.75, SOUTH_Z + 0.05, ["gv-armchair-round-moss"], [0, 1, 0, 1]);
  if (w > WIDE_M) onCarpet(pen, "gv-air-hockey-coral", "#2f4f7c", w / 2, TABLE_Z, 3.7);
  pen.put("gv-rug-star-coral", doorX, 6.5);
  pen.hang("gv-dartboard-coral", 6.6, "west"); pen.hang("gv-pennant-team-coral", 4.3, "west"); pen.hang("gv-wall-shelf-trophies-walnut", 5, "east");
}

export const GAMES: PlaceDesign = {
  id: "games", name: { en: "Game room", th: "ห้องเกม" }, kind: "place", colour: "#8a6fc4", minWidth: 9, maxWidth: 14,
  looks: [
    { floor: ["carpet", "#4a3f7c"], wall: ["dots", "#6a55b0"], outside: ["siding", "#6a58a8"] },
    { floor: ["planks", "#8a5634"], wall: ["wainscot", "#1f5e4c"], outside: ["siding", "#3b7a66"] },
  ],
  draw(pen, { doorX, look }) {
    if (look === 0) arcade(pen, doorX); else club(pen, doorX);
    entrance(pen, doorX, "dice", look === 0 ? "plum" : "moss");
    doorGarden(pen, doorX, [["gv-topiary-cat-green", "gv-bush-flowers-violet", "gv-bush-flowers-pink"], ["gv-bush-flowers-violet", "gv-bike-rack", "gv-bush-flowers-pink"], ["gv-flowers-tulips-mixed", "gv-flowers-lavender"]]);
  },
};
