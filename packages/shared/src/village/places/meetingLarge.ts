import type { PlaceDesign, ShellLook } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { doorGarden, entrance, laden, lay, tableWithSeats, type DoorColour, type DoorGarden, type OnTable } from "../scenes.js";

const TABLE_Z = 4.3;
/** From this width on people also sit at the ends of the long table, and more stands along the walls. */
const WIDE_M = 9.6;
/** What lies on the two long tables: charts and a jug of water, and a summer table with fruit and flowers. */
const COUNCIL_TABLE: readonly OnTable[] = [["gv-table-charts", 0, 0], ["gv-laptop-open-navy", -1.95, 0.35], ["gv-notebook-coral", -1.25, 0.4], ["gv-drink-water-jug", -1.25, -0.25], ["gv-laptop-open-rose", 1.2, 0.35], ["gv-paper-stack", 1.35, -0.35], ["gv-drink-mug-mustard", 1.95, 0.1]];
const LAKE_TABLE: readonly OnTable[] = [["gv-laptop-open-rose", -0.3, -1.75, 1], ["gv-drink-water-jug", 0.25, -1.55], ["gv-vase-tulips-yellow", 0, -0.8], ["gv-food-fruit-bowl", 0, 0], ["gv-notebook-teal", 0.4, 0.75], ["gv-drink-juice-orange", -0.3, 0.75], ["gv-laptop-open-mustard", 0.3, 1.7, 3], ["gv-paper-stack", -0.35, 1.6]];

/** The council room: dark wood, a map of the world and a wall of screens. */
function councilRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2, wide = w > WIDE_M, ends = wide ? 1 : 0;
  pen.rug(["plush", "#33508f"], x, TABLE_Z, wide ? 7.6 : 6.2, 4.6);
  lay(pen, tableWithSeats(pen, "gv-table-meeting-10-walnut", x, TABLE_Z, ["gv-chair-boss-cognac"], [5, ends, 5, ends]), COUNCIL_TABLE);
  pen.hang("gv-wall-tv-grid", x); pen.hang("gv-picture-world-map-gold", 1.25); pen.hang("gv-picture-city-night-gold", w - 1.2);
  laden(pen, "north", "gv-sideboard-walnut", 1.3, ["gv-globe", "gv-trophy-gold", "gv-ship-in-bottle-navy"]); laden(pen, "north", "gv-bookshelf-low-walnut", w - 1.2, ["gv-bonsai-coral", "gv-hourglass-coral"]);
  if (wide) for (const at of [(2.49 + x - 1.82) / 2, (w - 2.2 + x + 1.82) / 2]) pen.put("gv-snake-plant-navy", at, 0.4);
  laden(pen, "west", "gv-bookshelf-low-walnut", 3, ["gv-book-stack-warm", "gv-piggy-bank-rose"]); pen.against("west", "gv-planter-long-snake-walnut", 5.2); laden(pen, "east", "gv-bookshelf-low-walnut", 2.9, ["gv-camera-coral", "gv-photo-frame-hills-honey"]); pen.put("gv-fern-navy", w - 0.6, 4.7);
  laden(pen, "west", "gv-kitchen-counter-wide-walnut", 7.4, ["gv-coffee-machine-coral", "gv-drink-coffee-cream"]); pen.put("gv-water-cooler-pearl", 1.15, 8.5);
  pen.put("gv-armchair-coral", w - 0.6, 6, 3); pen.put("gv-armchair-coral", w - 0.6, 8.2, 3); pen.on(pen.put("gv-side-table-walnut", w - 0.5, 7.1), "gv-lamp-table-stained-glass-navy"); pen.put("gv-coat-rack-walnut", w - 2, 8.3);
  if (wide) { pen.put("gv-peace-lily-navy", x - 1.6, 8.4); pen.put("gv-rug-persian-ruby", w - 1.4, 7.1, 1); }
  pen.hang("gv-clock-world-walnut", 5.6, "west"); pen.hang("gv-flag-star-navy", 5.4, "east");
}

/** The lake house: light wood, a view of the water and a long table toward the screen. */
function lakeRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2, wide = w > WIDE_M, view = wide ? "gv-window-panorama-honey" : "gv-window-wide-honey", side = (x - 1.45) / 2;
  pen.rug(["plush", "#c9743f"], x, 4.6, 4.2, 5.8);
  lay(pen, tableWithSeats(pen, "gv-table-meeting-10-birch", x, 4.6, ["gv-chair-mesh-teal"], [0, 5, 0, 5], { turn: 1 }), LAKE_TABLE);
  pen.hang("gv-projector-screen-white", x); pen.hang(view, side); pen.hang(view, w - side);
  pen.put("gv-areca-palm-white", 0.9, 0.9); pen.put("gv-bird-of-paradise-white", w - 0.8, 0.8);
  laden(pen, "west", "gv-kitchen-counter-wide-teal", 3, ["gv-kettle-coral", "gv-drink-mug-mustard"]); laden(pen, "west", "gv-kitchen-counter-wide-teal", 5, ["gv-food-fruit-bowl", "gv-food-cookies"]); pen.put("gv-bar-stool-round-coral", 1.15, 2.8); pen.put("gv-bar-stool-round-coral", 1.15, 4.8);
  pen.put("gv-rug-round-teal", 1.35, 7.5); pen.put("gv-pouf-knitted-mustard", 0.75, 6.9); pen.put("gv-pouf-knitted-mustard", 1.9, 6.9); pen.on(pen.put("gv-side-table-stump-birch", 1.3, 7.9), "gv-drink-teapot-coral"); pen.put("gv-fern-white", 0.6, 8.5);
  pen.against("east", "gv-sofa-two-coral", 3.6); pen.on(pen.put("gv-side-table-birch", w - 0.5, 2.1), "gv-lamp-table-ceramic-teal"); laden(pen, "east", "gv-bookshelf-low-birch", 5.9, ["gv-ship-in-bottle-coral", "gv-radio-mustard"]);
  pen.put("gv-easel-sunset", w - 0.8, 8.1); pen.put("gv-lotus-jar-blue", w - 2, 8.4);
  if (wide) { pen.put("gv-rug-border-teal", w - 2, 3.6, 1); pen.put("gv-coffee-table-birch", w - 2, 3.6, 1); pen.put("gv-table-stand-up-dressed-birch", 2.2, 3.8); }
  pen.hang("gv-window-wide-honey", 7, "west"); pen.hang("gv-picture-sea-honey", 3.6, "east");
}

/** The workshop: tables pushed together in a horseshoe, with notes and drawings on every wall. */
function workshopRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2, wide = w > WIDE_M, ROW_Z = 5.1, HALF = 2;
  pen.rug(["plush", "#3c5a78"], x, 4.4, 6.6, 4.8); pen.put("gv-rug-star-mustard", x, 3.6);
  const things = ["gv-laptop-open-teal", "gv-sticky-notes", "gv-laptop-open-rose", "gv-paper-stack", "gv-drink-mug-coral", "gv-laptop-open-mustard", "gv-notebook-coral", "gv-small-pilea-white", "gv-laptop-open-navy"];
  const places = [[-HALF, 2], [-HALF, 1], [-HALF, 0], [-1, 0], [0, 0], [1, 0], [HALF, 0], [HALF, 1], [HALF, 2]] as const;
  places.forEach(([dx, north], i) => {
    pen.on(pen.put("gv-cafe-table-square-honey", x + dx, ROW_Z - north), things[i]!, 0, 0, dx === -HALF ? 1 : dx === HALF ? 3 : 2);
    if (Math.abs(dx) === HALF) pen.put("gv-chair-visitor-teal", x + dx * 1.46, ROW_Z - north, dx < 0 ? 1 : 3);
    if (!north) pen.put("gv-chair-visitor-teal", x + dx, ROW_Z + 0.92, 2);
  });
  pen.hang("gv-board-kanban", 1.65); pen.hang("gv-wall-tv-call", Math.max(x, 4.5)); pen.hang("gv-board-white-honey", w - 1.25);
  pen.put("gv-block-tower-giant", w - 0.85, 7.9); pen.put("gv-beanbag-coral", w - 2.1, 8.1, 3);
  laden(pen, "west", "gv-kitchen-counter-wide-coral", 7.5, ["gv-coffee-machine-teal", "gv-food-donuts"]); pen.put("gv-sorting-bins", 1.9, 8.55);
  pen.put("gv-monstera-white", 0.65, 0.8); pen.put("gv-flip-chart-coral", w - 0.75, 1.2);
  if (wide) { if (w > 11.3) pen.hang("gv-neon-bolt-yellow", 4); pen.against("west", "gv-shelf-cubes-honey", 3.2); laden(pen, "east", "gv-bookshelf-low-honey", 3.6, ["gv-robot-toy-coral", "gv-globe"]); pen.put("gv-whiteboard-easel-honey", w - 0.8, 5.6); }
  pen.hang("gv-board-cork-honey", 5, "west"); pen.hang("gv-pennant-team-teal", 5, "east");
}

type Scene = { look: ShellLook; room(pen: RoomPen): void; door: DoorColour; garden: DoorGarden };
const SCENES: readonly Scene[] = [
  { room: councilRoom, door: "navy", look: { floor: ["parquet", "#a06a3e"], wall: ["wainscot", "#8c3540"], outside: ["brick"] }, garden: [["gv-bush-flowers-red", "gv-bench-stone"], ["gv-bench-stone", "gv-bush-flowers-red"], ["gv-flowers-roses-red", "gv-flowers-roses-white"]] },
  { room: lakeRoom, door: "teal", look: { floor: ["planks", "#d0a26a"], wall: ["stripes", "#2f7d7a"], outside: ["siding", "#3d8f8a"] }, garden: [["gv-bush-hydrangea-blue", "gv-lotus-jar-blue"], ["gv-bench-park-teal", "gv-bush-hydrangea-white"], ["gv-flowers-daisies-white", "gv-flowers-lavender"]] },
  { room: workshopRoom, door: "coral", look: { floor: ["carpet", "#5f7f9c"], wall: ["plaster", "#d9822b"], outside: ["siding", "#dc9a45"] }, garden: [["gv-bush-flowers-yellow", "gv-planter-long-mixed-honey"], ["gv-bike-rack", "gv-bush-berries-gold"], ["gv-flowers-marigolds-yellow", "gv-flowers-tulips-red"]] },
];

/** Rooms for ten to twelve, with a big screen and drinks at the side. */
export const MEETING_LARGE: PlaceDesign = {
  id: "meeting-large", name: { en: "Large meeting room", th: "ห้องประชุมใหญ่" }, kind: "meeting", colour: "#6f8fd8", minWidth: 8.6, maxWidth: 12,
  looks: SCENES.map(({ look }) => look),
  draw(pen, { look, doorX }) { const { room, garden, door } = SCENES[look]!; room(pen); entrance(pen, doorX, "table", door); doorGarden(pen, doorX, garden); },
};
