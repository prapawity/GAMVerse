import type { PlaceDesign } from "../designTypes.js";
import { RoomPen } from "../roomPen.js";
import { entrance, inLine, laden, SIGN_END_M, tableWithSeats } from "../scenes.js";

/** Wood, windows, lamps and chairs of one library, its rugs, and the things on its low shelves. */
type Style = { wood: string; window: string; seat: string; lamp: string; chair: string; table: string; rug: string; nook: string; west: string; east: string; treasure: string; shelf: readonly string[] };
const STYLES: readonly Style[] = [
  { wood: "walnut", window: "gv-window-stained-dark", seat: "coral", lamp: "gv-lamp-table-stained-glass-teal", chair: "gv-chair-cantilever-bottle", table: "walnut", rug: "#8c3a35", nook: "#2f6b72", west: "gv-wing-chair-coral", east: "gv-armchair-coral", treasure: "gv-floor-clock-walnut", shelf: ["gv-globe", "gv-small-snake-plant-clay", "gv-book-stack-warm"] },
  { wood: "birch", window: "gv-window-arched-white", seat: "coral", lamp: "gv-lamp-table-mushroom-coral", chair: "gv-chair-visitor-coral", table: "honey", rug: "#34608a", nook: "#d79a35", west: "gv-egg-chair-teal", east: "gv-beanbag-coral", treasure: "gv-telescope-coral", shelf: ["gv-ship-in-bottle-coral", "gv-small-tulips-white", "gv-snow-globe-teal"] },
];
const TABLE_Z = 5.15, WINDOW_M = 1.3, NOOK_Z = 7.2, DESK_Z = 3.35, LONG_TABLE_FROM_M = 10.6;

export const LIBRARY: PlaceDesign = {
  id: "library", name: { en: "Library", th: "ห้องสมุด" }, kind: "place", colour: "#a9744f", minWidth: 8.2, maxWidth: 12.5,
  looks: [
    { floor: ["herringbone", "#96603a"], wall: ["wainscot", "#2f6b58"], outside: ["brick"] },
    { floor: ["planks", "#b98350"], wall: ["dots", "#3f7f9c"], outside: ["siding", "#5b9ab5"] },
  ],
  draw(pen, { look, doorX }) {
    const room = look === 1 ? new RoomPen(pen.map, pen.id, pen.area, pen.pick, !pen.mirrored) : pen, style = STYLES[look]!, w = room.width, c = w / 2, shelf = `gv-bookshelf-low-${style.wood}`;
    shelves(room, style);
    readingTable(room, style, c, w > LONG_TABLE_FROM_M);
    quietDesk(room, style, 0.95); quietDesk(room, style, w - 0.95);
    nook(room, style, "west"); nook(room, style, "east");
    laden(room, "south", shelf, 1.1, style.shelf); laden(room, "south", shelf, w - 1.1, [...style.shelf].reverse());
    entrance(pen, doorX, "book", look === 0 ? "moss" : "navy");
    room.hang("gv-sign-quiet-teal", 5.4, "west"); room.hang("gv-picture-world-map-gold", 5.6, "east");
  },
  front(pen, pathX) {
    inLine(pen, 0, pathX - 1.05, ["gv-street-library-coral", "gv-bench-park-oak", "gv-bush-round-green"], 1.35);
    inLine(pen, pathX + SIGN_END_M, pen.width, ["gv-bird-house-teal", "gv-hedge-low-straight-white-flowers", "gv-tree-young-green", "gv-hedge-low-end-white-flowers"], 1.35);
  },
};

/** A wall of books with ladders, and a window with a seat in its middle. */
function shelves(room: RoomPen, { wood, window, seat }: Style): void {
  const c = room.width / 2, wall = [`gv-shelf-library-${wood}`, `gv-bookshelf-narrow-1-${wood}`, `gv-bookshelf-narrow-1-${wood}`];
  inLine(room, 0, c - WINDOW_M / 2, wall, "north"); inLine(room, c + WINDOW_M / 2, room.width, wall, "north");
  room.hang(window, c); room.against("north", `gv-pouf-knitted-${seat}`, c);
}
/** The long table under its lamps, where people read together. */
function readingTable(room: RoomPen, { table, chair, lamp, rug }: Style, x: number, long: boolean): void {
  room.rug(["plush", rug], x, TABLE_Z, long ? 5.8 : 3.8, 3.3);
  const seats = long ? 5 : 3, top = tableWithSeats(room, `gv-table-meeting-${long ? 10 : 6}-${table}`, x, TABLE_Z, [chair], [seats, 0, seats, 0], { step: 0.88 });
  for (const dx of long ? [-1.55, 0, 1.55] : [-0.8, 0.8]) room.on(top, lamp, dx, -0.08);
  room.on(top, "gv-book-open-coral", long ? 0.78 : 0, 0.3); room.on(top, "gv-book-stack-cool", long ? -0.8 : 0, -0.35);
}
/** A desk for one, with its back to the books. */
function quietDesk(room: RoomPen, { wood, chair, lamp }: Style, x: number): void {
  room.on(tableWithSeats(room, `gv-desk-writing-${wood}`, x, DESK_Z, [chair], [1, 0, 0, 0], { turn: 2 }), lamp, -0.4, 0.05);
}
/** A soft chair with a lamp and a small table; the finest thing of the library stands beside the east one. */
function nook(room: RoomPen, { west, east, nook, wood, treasure }: Style, side: "west" | "east"): void {
  const at = (x: number) => side === "west" ? x : room.width - x;
  room.rug(["plush", nook], at(1.25), NOOK_Z, 2.4, 2, { shape: "round" });
  room.put(side === "west" ? west : east, at(0.75), NOOK_Z, side === "west" ? 1 : 3);
  room.put(side === "west" ? "gv-lamp-floor-cream" : treasure, at(side === "west" ? 0.45 : 0.55), side === "west" ? 5.95 : 5.4);
  room.on(room.put(`gv-side-table-${wood}`, at(1.85), NOOK_Z + 0.35), side === "west" ? "gv-book-open-teal" : "gv-drink-coffee-cream");
}
