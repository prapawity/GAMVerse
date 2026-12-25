import type { PlaceDesign } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { entrance, inLine, laden, SIGN_END_M, tableWithSeats } from "../scenes.js";

/** From here on there is room for one more scene on each side of the sofas. */
const WIDE_M = 9.6, SOFAS_Z = 3.35, SOUTH_CORNERS_Z = 6.95;

export const LOUNGE: PlaceDesign = {
  id: "lounge", name: { en: "Lounge", th: "ห้องนั่งเล่น" }, kind: "place", colour: "#90be6d", minWidth: 8, maxWidth: 13,
  looks: [
    { floor: ["planks", "#a86c3e"], wall: ["leaves", "#4c7a52"], outside: ["siding", "#6fae86"] },
    { floor: ["herringbone", "#c08e5c"], wall: ["wainscot", "#dd9c3a"], outside: ["siding", "#e0ad55"] },
  ],
  draw(pen, { look, doorX }) { if (look === 0) fireside(pen); else sunroom(pen); entrance(pen, doorX, "sofa", look === 0 ? "walnut" : "teal"); },
  front(pen, pathX) {
    pen.put("gv-bench-swing-teal", pathX - 2.55, 1.35);
    inLine(pen, 0, pathX - 3.9, ["gv-bush-hydrangea-blue", "gv-bush-flowers-pink", "gv-bush-hydrangea-white"], 1.2);
    inLine(pen, pathX + SIGN_END_M, pen.width, ["gv-topiary-cat-green", "gv-bush-hydrangea-pink", "gv-bush-hydrangea-blue", "gv-bush-flowers-white", "gv-bush-hydrangea-violet"], 1.2);
    for (const [at, flowers] of [[pathX - 2, "daisies-white"], [pathX + 2.1, "daisies-yellow"], [pathX - 4.6, "daisies-pink"], [pathX + 4.6, "daisies-white"]] as const) if (at > 0.8 && at < pen.width - 0.8) pen.put(`gv-flowers-${flowers}`, at, 2.05);
  },
};

/** Leather sofas around a rug, a fire with a sleeping dog, books, records and a game of chess. */
function fireside(room: RoomPen): void {
  const w = room.width, c = w / 2;
  room.against("north", "gv-fireplace-brick", c);
  inLine(room, 0, c - 1.15, ["gv-bookshelf-wide-1-walnut", "gv-snake-plant-clay", "gv-bookshelf-wide-2-walnut"], "north");
  inLine(room, c + 1.15, w, ["gv-record-cabinet-walnut", "gv-snake-plant-mustard", "gv-sideboard-walnut"], "north").filter(({ placed }) => placed.width > 1)
    .forEach(({ x }, i) => room.hang(["gv-poster-vinyl-coral", "gv-picture-mountains-gold"][i]!, x + 0.35));

  room.rug(["plush", "#7d2f38"], c, SOFAS_Z, 5.1, 3.6);
  room.put("gv-rug-persian-ruby", c, SOFAS_Z);
  room.put("gv-dog-sleeping-golden", c + 0.2, 1.62);
  room.on(room.put("gv-coffee-table-tray-walnut", c, SOFAS_Z), "gv-drink-mug-mustard", 0.4, 0.22);
  for (const side of [-1, 1]) room.put("gv-sofa-chesterfield-cognac", c + side * 1.95, SOFAS_Z, side < 0 ? 1 : 3);
  room.put("gv-wing-chair-mustard", c + 0.7, SOFAS_Z + 1.75, 2);
  room.on(room.put("gv-side-table-walnut", c + 1.95, SOFAS_Z + 1.78), "gv-lamp-table-stained-glass-teal");
  room.put("gv-lamp-floor-mustard", c - 1.95, SOFAS_Z - 1.6);

  room.rug(["plush", "#3f7566"], 1.65, SOUTH_CORNERS_Z, 3, 2.3, { shape: "round" });
  tableWithSeats(room, "gv-chess-table-walnut", 1.65, SOUTH_CORNERS_Z, ["gv-armchair-round-mustard"], [0, 1, 0, 1]);
  laden(room, "south", "gv-bookshelf-low-walnut", 1.1, ["gv-globe", "gv-small-tulips-white"]);
  room.rug(["plush", "#c98a2e"], w - 1.35, SOUTH_CORNERS_Z, 2.5, 2.3, { shape: "round" });
  room.put("gv-sofa-loveseat-moss", w - 0.6, SOUTH_CORNERS_Z, 3);
  room.on(room.put("gv-side-table-stump-oak", w - 1.75, SOUTH_CORNERS_Z + 0.2), "gv-drink-teapot-teal");
  laden(room, "south", "gv-bookshelf-low-walnut", w - 1.1, ["gv-small-snake-plant-mustard", "gv-radio-coral"]);
  if (w > WIDE_M) {
    room.rug(["plush", "#3d5a80"], 1.35, 3.1, 2.4, 2.8, { shape: "round" });
    room.put("gv-rocking-chair-walnut", 0.85, 3.2, 1); room.put("gv-knitting-basket-rose", 1.85, 3.95); room.on(room.put("gv-side-table-basket-honey", 0.65, 2.1), "gv-tea-set-teal");
    room.put("gv-cat-tree-cream", w - 1, 2.9); room.put("gv-cat-bed-coral", w - 0.95, 4.3);
    room.put("gv-armchair-moss", w - 3.1, SOUTH_CORNERS_Z, 1); room.put("gv-lamp-tripod-cream", w - 0.5, 5.6);
  }
}

/** Two round sofas between fish, birds and big plants. */
function sunroom(room: RoomPen): void {
  const w = room.width, c = w / 2, side = c - 1.15, wide = side > 3.2, window = `gv-window-${wide ? "panorama" : "wide"}-white`;
  room.against("north", "gv-aquarium-large-honey", c); room.hang("gv-window-strip-white", c);
  for (const x of [side / 2, w - side / 2]) { room.hang(window, x); laden(room, "north", "gv-planter-long-mixed-honey", x, []); }
  for (const x of [0.6, w - 0.6]) room.hang(x < c ? "gv-hanging-pearls-cream" : "gv-hanging-ivy-cream", x);
  room.rug(["plush", "#2f7f86"], c, 4.15, 4.9, 4.5, { shape: "round" });
  room.put("gv-sofa-curved-cream", c, 2.85, 0); room.on(room.put("gv-coffee-table-plain-honey", c, 4.15), "gv-tea-set-coral"); room.put("gv-sofa-curved-cream", c, 5.45, 2);
  room.put("gv-lamp-paper-cream", c - 1.95, 2.1); room.put("gv-lamp-paper-cream", c + 2.1, 5.85);
  for (const x of [1.3, w - 1.3]) room.rug(["plush", "#c9566b"], x, 7, 2.4, 2.2, { shape: "round" });
  room.put("gv-cocoon-chair-coral", 0.9, 7, 1); room.on(room.put("gv-side-table-honey", 1.9, 7.4), "gv-drink-iced-thai-tea");
  room.put("gv-papasan-chair-coral", w - 0.9, 7, 3); room.on(room.put("gv-side-table-honey", w - 2.05, 7.4), "gv-book-open-teal");
  room.put("gv-parrot-scarlet", 0.65, 4.7); room.put("gv-fern-basket", 0.6, 5.6); room.put("gv-pet-bowls-teal", 0.75, 3.7);
  room.put("gv-cat-tree-teal", w - 0.85, 4.6); room.put("gv-pet-toys", w - 0.65, 5.7); room.put("gv-cat-sitting-grey", w - 0.7, 3.3);
  if (w > WIDE_M) { room.put("gv-hammock-coral", 1.3, 2.6); room.put("gv-duck-yellow", 1.9, 3.7); room.put("gv-monstera-basket", w - 1.1, 2.4); room.put("gv-olive-tree-basket", w - 2, 1.7); }
  inLine(room, 0, c - 1.2, ["gv-planter-long-lavender-honey", "gv-planter-long-snake-honey"], "south");
  inLine(room, c + 1.2, w, ["gv-planter-long-mixed-honey", "gv-planter-long-lavender-honey"], "south");
}
