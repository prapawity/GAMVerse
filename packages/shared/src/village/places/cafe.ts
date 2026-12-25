import type { PlaceDesign } from "../designTypes.js";
import { RoomPen } from "../roomPen.js";
import { entrance, SIGN_END_M, tableWithSeats } from "../scenes.js";

/** What one café is made of: the fronts of its counters, its big coffee machine, seats, tables and signs. */
type Style = { counter: string; machine: string; grinder: string; bench: string; sofa: string; rug: string; chair: string; table: string; long: string; longChair: string; stool: string; bar: string; wood: string; sign: string; garland: string };
const STYLES: readonly Style[] = [
  { counter: "teal", machine: "coral", grinder: "coral", bench: "teal", sofa: "mustard", rug: "#b8483f", chair: "gv-cafe-chair-ladder-teal", table: "gv-cafe-table-round-honey", long: "honey", longChair: "gv-cafe-chair-bentwood-walnut", stool: "gv-bar-stool-back-coral", bar: "honey", wood: "honey", sign: "orange", garland: "gv-wall-bulbs-warm" },
  { counter: "coral", machine: "cream", grinder: "cream", bench: "moss", sofa: "coral", rug: "#e3b04f", chair: "gv-cafe-chair-bentwood-honey", table: "gv-cafe-table-cloth-coral", long: "birch", longChair: "gv-cafe-chair-steel-coral", stool: "gv-bar-stool-back-mustard", bar: "birch", wood: "birch", sign: "green", garland: "gv-string-leaves-rose" },
  { counter: "walnut", machine: "mustard", grinder: "steel", bench: "navy", sofa: "navy", rug: "#c98a2e", chair: "gv-cafe-chair-steel-mustard", table: "gv-cafe-table-stone-white-marble", long: "walnut", longChair: "gv-cafe-chair-ladder-mustard", stool: "gv-bar-stool-back-mustard", bar: "walnut", wood: "walnut", sign: "yellow", garland: "gv-wall-lanterns-red" },
];
/** Middles of the counter, the seats at the window, and half of the way from the door. */
const COUNTER_Z = 2.55, STOOL_Z = 7.95, LONG_TABLE_Z = 5.3, HALF_WAY_M = 1.35, KITCHEN_SHARE = 0.58, KITCHEN_MAX_M = 11.2;
const BOOTH = { z: 5.2, widthM: 2.8, depthM: 2.02 } as const, TABLE_COLUMN_M = 2.5, TABLE_ROWS_Z = [4.85, 6.95] as const;
const TREATS = ["gv-drink-coffee-coral", "gv-food-croissants", "gv-drink-iced-latte", "gv-food-cake-slice-strawberry", "gv-drink-coffee-teal", "gv-food-pancakes", "gv-drink-iced-thai-tea", "gv-food-donuts", "gv-drink-coffee-mustard", "gv-drink-coffee-coral"];
const LUNCH = ["gv-food-salad", "gv-food-pad-thai", "gv-drink-water-jug", "gv-food-basil-rice", "gv-food-som-tam", "gv-food-fruit-bowl", "gv-food-noodle-soup"];

export const CAFE: PlaceDesign = {
  id: "cafe", name: { en: "Café", th: "คาเฟ่" }, kind: "place", colour: "#d98a4e", minWidth: 11, maxWidth: 20,
  looks: [
    { floor: ["checker", "#e9c79c"], wall: ["brick", "#a8523c"], outside: ["brick"] },
    { floor: ["planks", "#c08a52"], wall: ["leaves", "#5f8f58"], outside: ["siding", "#7fae74"] },
    { floor: ["parquet", "#96603a"], wall: ["wainscot", "#3d4c86"], outside: ["siding", "#4a5a94"] },
  ],
  draw(pen, { look, doorX }) {
    // The second café is laid out the other way round.
    const room = look === 1 ? new RoomPen(pen.map, pen.id, pen.area, pen.pick, !pen.mirrored) : pen, style = STYLES[look]!, west = doorX - HALF_WAY_M, east = doorX + HALF_WAY_M;
    const end = kitchen(room, style), sofaX = room.width - 2;
    selfService(room, style, end, sofaX - 2.35);
    cosyCorner(room, style, sofaX);
    let x = 0;
    for (let n = 0; n < 2 && x + BOOTH.widthM <= west - 1; n += 1, x += BOOTH.widthM) for (const row of [0, 1]) booth(room, x, BOOTH.z + row * BOOTH.depthM, style);
    tables(room, x + 0.2, west, TABLE_ROWS_Z, style);
    longTable(room, room.width - 2, style);
    tables(room, east, room.width - 3.9, [LONG_TABLE_Z], style);
    windowBar(room, east + 0.9, style);
    room.put("gv-umbrella-stand-teal", east + 0.45, 8.55);
    entrance(pen, doorX, "cup", "coral");
    ["gv-poster-coffee-coral", "gv-picture-fruit-honey"].forEach((picture, i) => { room.hang(picture, 4.6 + i * 2.6, "west"); room.hang(picture, 7.2 - i * 2.6, "east"); });
  },
  front(pen, pathX) {
    drawTerrace(pen.part("west", 0, 0, pathX - 1, pen.depth), false); drawTerrace(pen.part("east", pathX + 1, 0, pen.width - pathX - 1, pen.depth), true);
  },
};

/** The kitchen along the north wall and the long counter in front of it. Returns where they end. */
function kitchen(room: RoomPen, { counter, wood, machine, grinder, sign, garland }: Style): number {
  const wide = Math.min(KITCHEN_MAX_M, room.width * KITCHEN_SHARE), glass = `gv-kitchen-wall-cabinet-glass-${counter}`;
  room.rug(["tiles", "#bccfc8"], wide / 2, 1.25, wide, 2.5);
  const run: readonly (readonly [asset: string, width: number, above: string | null, tops?: readonly string[]])[] = [
    ["gv-fridge-double-cream", 1.38, null], [`gv-kitchen-prep-${counter}`, 2, "gv-cafe-menu-wall-honey"], [`gv-kitchen-range-${counter}`, 1.5, `gv-kitchen-hood-${counter}`], [`gv-kitchen-sink-${counter}`, 1.5, `gv-kitchen-mug-shelf-${wood}`],
    [`gv-kitchen-counter-wide-${counter}`, 2, `gv-kitchen-spice-shelf-${wood}`, ["gv-stand-mixer-cream", "gv-rice-cooker-mint"]], [`gv-kitchen-dishwasher-${counter}`, 1, glass, ["gv-toaster-coral"]], [`gv-kitchen-shelves-${counter}`, 1, glass, ["gv-kitchen-mortar"]], [`gv-kitchen-drawers-${counter}`, 1, null, ["gv-blender-coral"]],
  ];
  let x = 0.04;
  for (const [asset, width, above, tops = []] of run) {
    if (x + width > wide + 0.1) break;
    const base = room.against("north", asset, x + width / 2);
    tops.forEach((top, i) => room.on(base, top, (i - (tops.length - 1) / 2) * 0.95));
    if (above) room.hang(above, x + width / 2);
    x += width;
  }
  const kitchenEnd = x, bar: (readonly [asset: string, width: number, ...tops: (readonly [string, number])[]])[] = [
    [`gv-cafe-pastry-case-${counter}`, 2], [`gv-cafe-counter-${counter}`, 2, ["gv-cafe-till-coral", -0.5], ["gv-food-cupcakes", 0.45]], [`gv-cafe-counter-${counter}`, 2, [`gv-coffee-machine-${machine}`, -0.4], [`gv-coffee-grinder-${grinder}`, 0.5]],
    ...(wide > 8.6 ? [["gv-cafe-ice-cream-freezer-mint", 1.76] as const] : []), ...(wide > 10.6 ? [[`gv-cafe-counter-${counter}`, 2, ["gv-food-bread-basket", -0.5], ["gv-drink-water-jug", 0.4]] as const] : []), [`gv-cafe-counter-corner-${counter}`, 0.75, ["gv-vase-tulips-yellow", 0]],
  ];
  x = 0.04;
  for (const [asset, width, ...tops] of bar) { const base = room.put(asset, x + width / 2, COUNTER_Z); for (const [top, dx] of tops) room.on(base, top, dx); x += width; }
  room.hang(`gv-neon-coffee-${sign}`, kitchenEnd + 0.75);
  if (room.width - kitchenEnd > 8.2) room.hang(garland, room.width - 5.1);
  return Math.max(kitchenEnd, x);
}

/** Between the counter and the sofa: cold drinks, water, and where the trays go back. */
function selfService(room: RoomPen, { counter, chair }: Style, from: number, to: number): void {
  let x = from + 0.08;
  const drinks = counter === "walnut" ? "navy" : counter;
  for (const [asset, width] of [["gv-recycling-station-honey", 1.85], [`gv-fridge-drinks-wide-${drinks}`, 1.85], ["gv-tray-trolley-mint", 1.15], ["gv-water-cooler-mint", 0.75]] as const) { if (x + width > to) continue; room.against("north", asset, x + width / 2); x += width; }
  for (let tableX = from + 1.6; tableX + 0.9 <= to; tableX += 2.6) { const table = tableWithSeats(room, "gv-cafe-table-high-honey", tableX, 2.9, [chair.includes("teal") ? "gv-bar-stool-back-coral" : "gv-bar-stool-back-teal"], [0, 1, 0, 1]); room.on(table, room.pick.from(TREATS)); }
}

function cosyCorner(room: RoomPen, { sofa, rug, wood }: Style, x: number): void {
  room.rug(["plush", rug], x, 1.65, 3.3, 2.7, { shape: "round" });
  room.hang("gv-window-panorama-white", x);
  room.against("north", `gv-sofa-two-${sofa}`, x);
  room.put(`gv-coffee-table-round-${wood}`, x, 1.95);
  room.put(`gv-armchair-round-${sofa}`, x + 1.38, 2.5, 3);
  room.put("gv-pothos-stand-white", room.width - 0.42, 0.42);
  if (room.width >= 14) room.put(`gv-armchair-round-${sofa}`, x - 1.5, 2.2, 1);
}

function booth(room: RoomPen, x: number, z: number, { bench, wood }: Style): void {
  room.put(`gv-booth-bench-${bench}`, x + 0.45, z, 1);
  const table = room.put(`gv-booth-table-${wood}`, x + 1.4, z, 1), treats = room.pick.shuffled(TREATS);
  room.put(`gv-booth-bench-${bench}`, x + 2.35, z, 3);
  room.on(table, treats[0]!, 0.08, 0.32); room.on(table, treats[1]!, 0.12, -0.1);
}

/** Small tables between `from` and `to`: people sit west and east of them, or north and south where that is too wide. */
function tables(room: RoomPen, from: number, to: number, rows: readonly number[], { table, chair }: Style): void {
  const free = to - from, columns = Math.floor(free / TABLE_COLUMN_M), narrow = columns === 0 && free >= 1.4;
  const set = (x: number, z: number, seats: readonly [number, number, number, number]) => { const placed = tableWithSeats(room, table, x, z, [chair], seats), treats = room.pick.shuffled(TREATS); room.on(placed, treats[0]!, -0.2, 0.12); room.on(placed, treats[1]!, 0.22, -0.14); };
  if (narrow) set(from + free / 2, rows.length > 1 ? 5.9 : rows[0]!, [1, 0, 1, 0]);
  for (let i = 0; i < columns; i += 1) rows.forEach((z, row) => set(from + (free / columns) * (i + 0.5) + (row ? 0.15 : -0.15), z, [0, 1, 0, 1]));
}

function longTable(room: RoomPen, x: number, { long, longChair }: Style): void {
  const table = tableWithSeats(room, `gv-cafe-table-long-${long}`, x, LONG_TABLE_Z, [longChair], [4, 0, 4, 0], { step: 0.78 });
  room.pick.shuffled(LUNCH).slice(0, 4).forEach((food, i) => room.on(table, food, (i - 1.5) * 0.75, i % 2 ? 0.18 : -0.12));
}

/** Stools along the south window, with a view of the street. Their backs show above the narrow bar, so one sees where to sit. */
function windowBar(room: RoomPen, from: number, { bar, stool }: Style): void {
  const things = ["gv-laptop-open-navy", "gv-drink-iced-latte", "gv-food-cake-slice-pandan", "gv-drink-coffee-mustard", "gv-book-stack-warm", "gv-drink-coffee-coral"];
  for (let x = room.width - 1.05, i = 0; x - 1 >= from; x -= 2) { const top = room.against("south", `gv-window-bar-${bar}`, x); for (const dx of [0.5, -0.5]) { room.on(top, things[i % things.length]!, dx); room.put(stool, x + dx, STOOL_Z); i += 1; } }
}

const TERRACE = { cartM: 2.3, setM: 2.45, tableZ: 0.95, edgeZ: 2.02 } as const, CLOTHS = ["gv-cafe-table-cloth-coral", "gv-cafe-table-stone-white-marble"] as const;
/** Boards with small tables, flowers toward the lane, and a coffee cart at the east end. Everything is low, so it hides no guest inside. */
function drawTerrace(pen: RoomPen, east: boolean): void {
  const { width, depth } = pen, inner = east ? SIGN_END_M - 1 : 0.15, at = (fromEnd: number) => east ? width - fromEnd : fromEnd;
  pen.rug(["deck", "#9c6238"], width / 2, depth / 2 - 0.05, width, depth - 0.1);
  let used = 0.1;
  if (east && width - inner > TERRACE.cartM + TERRACE.setM) { pen.put("gv-cart-coffee-teal", at(used + 1.05), 1.55); used += TERRACE.cartM; }
  const sets = Math.floor((width - inner - used) / TERRACE.setM), step = (width - inner - used) / Math.max(1, sets);
  for (let i = 0; i < sets; i += 1) pen.on(tableWithSeats(pen, CLOTHS[(i + (east ? 1 : 0)) % CLOTHS.length]!, at(used + step * (i + 0.5)), TERRACE.tableZ, ["gv-cafe-chair-cane-coral"], [0, 1, 0, 1]), i % 2 ? "gv-food-cake-slice-strawberry" : "gv-drink-coffee-coral", 0.18, 0.2);
  for (let i = 0; i < sets; i += 1) { const x = at(used + step * (i + 0.5)); pen.put(i % 2 ? "gv-flowers-daisies-yellow" : "gv-flowers-roses-red", x, TERRACE.edgeZ); }
  pen.put("gv-path-lantern-coral", at(width - 0.35), TERRACE.edgeZ);
}
