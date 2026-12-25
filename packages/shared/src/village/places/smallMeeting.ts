import type { PlaceDesign, ShellLook } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { doorGarden, entrance, laden, lay, tableWithSeats, type DoorColour, type DoorGarden } from "../scenes.js";

/** The middle of every table, a little north of the middle of the room, so that the way in stays free. */
const TABLE_Z = 4.1;
/** From this width on there is space for one thing more beside the board. */
const WIDE_M = 7.4;

/** The harbour: blue walls, an aquarium, a whale and a treasure chest. */
function whaleRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2;
  pen.rug(["plush", "#2a7590"], x, TABLE_Z, 4.6, 4);
  lay(pen, tableWithSeats(pen, "gv-table-meeting-oval-white", x, TABLE_Z, ["gv-chair-visitor-coral"], [3, 0, 3, 0]), [["gv-table-treasure-map", -0.15, 0], ["gv-fish-bowl-goldfish", 1.15, -0.1], ["gv-laptop-open-navy", -1.25, 0.15], ["gv-drink-mug-coral", 0.85, 0.5]]);
  pen.against("north", "gv-aquarium-large-oak", 1.2); pen.hang("gv-wall-tv-chart", (0.75 + w) / 2); pen.hang("gv-picture-whale-white", w - 0.82);
  pen.put("gv-peace-lily-teal", w - 0.6, 0.65); if (w > WIDE_M) pen.put("gv-lamp-floor-coral", 2.8, 0.45);
  laden(pen, "west", "gv-bookshelf-low-oak", 2.2, ["gv-ship-in-bottle-coral", "gv-globe"]); pen.against("west", "gv-planter-long-snake-white", 4.5);
  pen.against("east", "gv-water-cooler-sky", 2.1); pen.against("east", "gv-planter-long-lavender-white", 3.7);
  laden(pen, "east", "gv-kitchen-counter-wide-teal", 6.8, ["gv-coffee-machine-coral", "gv-drink-mug-mustard"]); pen.put("gv-fern-teal", w - 0.65, 8.4);
  pen.rug(["sand"], 1.05, 7.5, 2.1, 3); pen.put("gv-areca-palm-white", 0.75, 6.4); pen.put("gv-treasure-chest-honey", 1, 8); pen.put("gv-turtle", 1.7, 6.8);
  for (const z of [3.4, 5.4]) { pen.hang("gv-window-round-white", z, "west"); pen.hang("gv-window-round-white", z, "east"); }
}

/** The desert: terracotta walls, big cacti and a hammock. */
function cactusRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2;
  pen.rug(["plush", "#2f8f86"], x, TABLE_Z, 4.4, 4.4, { shape: "round" });
  lay(pen, tableWithSeats(pen, "gv-table-meeting-round-honey", x, TABLE_Z, ["gv-chair-visitor-mustard"], [2, 1, 2, 1], { step: 0.85 }), [["gv-succulent-bowl-teal", 0, -0.12], ["gv-drink-iced-thai-tea", -0.52, 0.2], ["gv-notebook-teal", 0.55, 0.2], ["gv-laptop-open-teal", 0, 0.55]]);
  pen.rug(["sand"], 1.05, 1, 2.1, 2); pen.put("gv-big-cactus-teal", 0.6, 0.45); pen.put("gv-big-cactus-mustard", 1.4, 0.8); pen.put("gv-small-happy-cactus-white", 0.5, 1.4); pen.put("gv-rocks-small", 1.4, 1.6);
  pen.hang("gv-board-chalk-honey", x + 0.1); pen.hang("gv-picture-retro-sun-honey", w - 0.75);
  laden(pen, "north", "gv-chest-of-drawers-honey", w - 0.9, ["gv-cactus-trio-walnut"]); if (w > WIDE_M + 0.3) pen.hang("gv-hanging-pearls-coral", 2.2);
  pen.put("gv-lotus-jar-brown", 0.6, 2.7); pen.against("east", "gv-planter-long-snake-honey", 2.4);
  pen.put("gv-rug-berber-coral", 1.05, 7.3, 1); pen.against("west", "gv-hammock-coral", 7.3); pen.on(pen.put("gv-side-table-stump-oak", 1.6, 6.5), "gv-drink-iced-thai-tea");
  pen.put("gv-coat-rack-honey", w - 0.85, 6.6); pen.put("gv-big-cactus-white", w - 0.6, 8.3); pen.put("gv-succulent-bowl-teal", w - 1.55, 8.3);
  pen.hang("gv-mirror-sun-gold", 4.1, "west"); pen.hang("gv-tapestry-woven-teal", 4.6, "east");
}

/** The jungle: leaves on the walls and the skeleton of a dinosaur. */
function dinosaurRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2;
  pen.rug(["plush", "#c79a4e"], x, TABLE_Z, 4.6, 4);
  lay(pen, tableWithSeats(pen, "gv-table-meeting-6-honey", x, TABLE_Z, ["gv-chair-mesh-coral"], [3, 0, 3, 0]), [["gv-table-fossils", 0, -0.05], ["gv-laptop-open-mustard", -1.1, 0.3], ["gv-small-fern-clay", 1.1, -0.25], ["gv-drink-mug-teal", 1.1, 0.4]]);
  pen.against("north", "gv-dinosaur-skeleton", 1.78); pen.hang("gv-board-white-honey", w - 1.25); if (w > WIDE_M) pen.hang("gv-hanging-ivy-mustard", 4.2);
  laden(pen, "west", "gv-bookshelf-low-walnut", 2.5, ["gv-hourglass-teal", "gv-globe", "gv-camera-coral"]); pen.put("gv-snake-plant-clay", 0.4, 3.9);
  pen.put("gv-fern-clay", w - 0.62, 0.95); laden(pen, "east", "gv-chest-of-drawers-walnut", 2.5, ["gv-terrarium-brass", "gv-book-stack-warm"]); pen.put("gv-fern-clay", w - 0.62, 4);
  pen.put("gv-monstera-clay", 0.7, 6.5); pen.put("gv-suitcases-teal", 1.12, 8.1);
  pen.rug(["soil"], w - 1.05, 7.5, 2.1, 3); pen.put("gv-bird-of-paradise-clay", w - 0.8, 6.6); pen.put("gv-rocks-mossy", w - 1, 8); pen.put("gv-mushrooms", w - 1.5, 7);
  pen.hang("gv-poster-dino-coral", 4.6, "east"); pen.hang("gv-poster-mushrooms-mustard", 4.6, "west");
}

/** The space centre: night-blue walls, a rocket, a telescope and a wall of screens. */
function rocketRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2, z = TABLE_Z + 0.2;
  pen.rug(["plush", "#2f3a72"], x, z, 4, 4.4);
  lay(pen, tableWithSeats(pen, "gv-table-meeting-6-white", x, z, ["gv-chair-mesh-coral"], [0, 3, 0, 3], { turn: 1 }), [["gv-table-rocket-plan", 0, -0.1, 1], ["gv-robot-toy-mustard", -0.1, -1.15], ["gv-drink-mug-coral", 0.3, 0.95], ["gv-laptop-open-navy", -0.25, 1.1]]);
  pen.hang("gv-wall-tv-grid", x); pen.put("gv-model-rocket-coral", w - 0.65, 0.8); pen.put("gv-telescope-white", 0.7, 0.8); if (w > WIDE_M) pen.hang("gv-neon-star-yellow", 1.1);
  laden(pen, "west", "gv-bookshelf-low-white", 2.6, ["gv-robot-toy-coral", "gv-lava-lamp-sunset", "gv-globe"]); laden(pen, "east", "gv-bookshelf-low-white", 2.6, ["gv-monitor-1", "gv-headphones-stand-coral"]);
  pen.put("gv-robot-helper-mustard", 1.45, 7.9); pen.put("gv-printer-3d-duck-orange", 0.65, 6.7); pen.put("gv-snake-plant-white", 0.45, 8.2);
  pen.put("gv-rug-star-mustard", w - 1.1, 7.7); pen.put("gv-beanbag-coral", w - 0.65, 7.9, 3); pen.on(pen.put("gv-side-table-white", w - 0.5, 6.6), "gv-lamp-table-moon-dark");
  pen.hang("gv-neon-planet-yellow", 5, "west"); pen.hang("gv-poster-planet-navy", 5, "east");
}

/** The tea house: tatami, cushions around a low table and a cherry tree. */
function cherryRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2, z = TABLE_Z + 0.4;
  pen.on(tableWithSeats(pen, "gv-kotatsu-rose", x, z, ["gv-floor-cushion-plum"], [2, 1, 2, 1], { step: 1.22 }), "gv-drink-teapot-teal", 0.5, 0.3);
  pen.rug(["gravel", "#cfc4b2"], 1.4, 1.2, 2.8, 2.4); pen.put("gv-tree-cherry-pink", 1.35, 1.3); pen.put("gv-stone-lantern", 0.55, 2.8); pen.put("gv-rocks-small", 2.1, 1.9);
  pen.hang("gv-board-white-honey", w - 1.6); laden(pen, "east", "gv-sideboard-walnut", 1.7, ["gv-bonsai-teal", "gv-vase-blossom-cream"]); if (w > WIDE_M) pen.hang("gv-picture-cherry-dark", 3.7);
  pen.put("gv-stepping-stones", x, 7.3, 1); pen.put("gv-bamboo-planter-clay", w - 0.75, 8.3); pen.put("gv-lotus-jar-green", w - 0.6, 6.9);
  pen.on(pen.put("gv-coffee-table-tray-walnut", 0.95, 7.2), "gv-candle-set-cream"); pen.put("gv-lamp-paper-cream", 0.6, 8.4); pen.put("gv-cat-sleeping-calico", 1.5, 8.3);
  pen.hang("gv-picture-koi-dark", 4.5, "west"); pen.hang("gv-blind-bamboo-walnut", 4.8, "east");
}

/** The log cabin: a stove, snow outside and a big teddy bear. */
function bearRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2;
  pen.rug(["plush", "#9c3b3a"], x, TABLE_Z, 4.4, 3.8);
  const table = tableWithSeats(pen, "gv-cafe-table-long-honey", x, TABLE_Z, ["gv-cafe-chair-ladder-teal"], [3, 0, 3, 0]);
  lay(pen, table, [["gv-laptop-open-rose", -1.15, 0.2], ["gv-tea-set-coral", 0, 0], ["gv-food-cookies", 0.85, -0.15], ["gv-notebook-teal", 1.3, 0.2]]);
  pen.hang("gv-window-snow-honey", 0.86); pen.put("gv-teddy-giant-honey", 0.8, 0.75); pen.hang("gv-projector-screen-white", (w + 0.35) / 2); pen.put("gv-wood-stove-coral", w - 0.65, 0.55); pen.against("east", "gv-log-basket-walnut", 1.8);
  laden(pen, "west", "gv-sideboard-oak", 2.9, ["gv-teddy-heart-cream", "gv-candle-set-coral"]); pen.against("east", "gv-bookshelf-low-oak", 3.7);
  pen.put("gv-rug-bear-brown", 1.15, 7.6); pen.put("gv-pouf-knitted-coral", 0.6, 6.3);
  pen.put("gv-rocking-chair-oak", w - 0.8, 7.8, 3); pen.put("gv-knitting-basket-teal", w - 0.6, 6.7);
  pen.hang("gv-coat-hooks-walnut", 6.2, "east"); pen.hang("gv-tapestry-quilt-coral", 5.2, "west");
}

type Scene = { look: ShellLook; room(pen: RoomPen): void; door: DoorColour; garden: DoorGarden };
const SCENES: readonly Scene[] = [
  { room: whaleRoom, door: "navy", look: { floor: ["planks", "#cfa572"], wall: ["wainscot", "#2f6f9f"], outside: ["siding", "#3f7fae"] }, garden: [["gv-bush-hydrangea-blue"], ["gv-lotus-jar-blue", "gv-small-lavender-white"], ["gv-flowers-daisies-white"]] },
  { room: cactusRoom, door: "coral", look: { floor: ["terrazzo", "#dcb98c"], wall: ["plaster", "#c4623c"], outside: ["siding", "#c96f45"] }, garden: [["gv-lotus-jar-brown", "gv-small-cactus-clay"], ["gv-rocks-big"], ["gv-flowers-marigolds-orange"]] },
  { room: dinosaurRoom, door: "moss", look: { floor: ["carpet", "#6b8650"], wall: ["leaves", "#3f7240"], outside: ["siding", "#5d8f55"] }, garden: [["gv-rocks-mossy"], ["gv-fern-clay", "gv-frog-prince"], ["gv-mushrooms"]] },
  { room: rocketRoom, door: "navy", look: { floor: ["carpet", "#4c5a92"], wall: ["dots", "#2f3870"], outside: ["siding", "#4a5396"] }, garden: [["gv-bush-flowers-violet"], ["gv-bush-flowers-blue"], ["gv-flowers-lavender"]] },
  { room: cherryRoom, door: "plum", look: { floor: ["tatami"], wall: ["wainscot", "#c9677c"], outside: ["siding", "#cf7a8c"] }, garden: [["gv-bush-flowers-pink"], ["gv-bird-bath"], ["gv-flowers-tulips-pink"]] },
  { room: bearRoom, door: "walnut", look: { floor: ["planks", "#b9854f"], wall: ["wood", "#8f5c34"], outside: ["wood", "#9a6a3e"] }, garden: [["gv-beehive"], ["gv-bush-berries-red"], ["gv-flowers-meadow"]] },
];

/** Rooms for six. Each has its own landmark, table and colours, so that "the room with the whale" is enough to find it. */
export const SMALL_MEETING: PlaceDesign = {
  id: "meeting-small", name: { en: "Meeting room", th: "ห้องประชุม" }, kind: "meeting", colour: "#8fb7ff", minWidth: 6.4, maxWidth: 8,
  looks: SCENES.map(({ look }) => look),
  draw(pen, { look, doorX }) { const { room, garden, door } = SCENES[look]!; room(pen); entrance(pen, doorX, "table", door); doorGarden(pen, doorX, garden); },
};
