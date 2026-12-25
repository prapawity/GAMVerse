import type { PlaceDesign, ShellLook } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { doorGarden, entrance, laden, type DoorColour, type DoorGarden } from "../scenes.js";

/** The middle of the seats. */
const TALK_Z = 4.1;
/** From this width on there is space for one thing more. */
const WIDE_M = 6.7;

/** The rain room: rain on two windows, a cloud on the floor, and two deep chairs under one lamp. */
function rainRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2;
  for (const side of [-1, 1]) pen.hang("gv-window-rain-white", x + side * 0.95);
  pen.against("north", "gv-bookshelf-narrow-1-honey", 0.6); pen.put("gv-umbrella-stand-mustard", w - 0.6, 0.5); pen.put("gv-lamp-floor-mustard", x, 0.75);
  pen.rug(["plush", "#e0a63c"], x, TALK_Z - 0.4, 4.7, 3.4, { shape: "round" }); pen.put("gv-rug-cloud-cream", x, TALK_Z - 0.4);
  for (const side of [-1, 1] as const) pen.put("gv-wing-chair-coral", x + side * 1.6, TALK_Z - 0.4, side < 0 ? 1 : 3);
  const table = pen.put("gv-coffee-table-round-honey", x, TALK_Z - 0.4); pen.on(table, "gv-drink-teapot-coral", -0.1, 0.05);
  pen.put("gv-footstool-coral", x, TALK_Z + 1.15);
  laden(pen, "west", "gv-bookshelf-low-honey", 6.6, ["gv-radio-coral", "gv-photo-frame-hills-honey"]); pen.put("gv-fern-white", 0.65, 8.3);
  pen.put("gv-cat-bed-mustard", w - 0.7, 6.4); pen.put("gv-magazine-rack-honey", w - 0.5, 7.7, 3);
  if (w > WIDE_M) { pen.put("gv-peace-lily-white", 0.55, 2); pen.put("gv-rubber-plant-white", w - 0.55, 1.9); }
  pen.hang("gv-picture-balloons-honey", 4.1, "west"); pen.hang("gv-picture-leaf-honey", 4.1, "east");
}

/** The cat room: a cat tree, a cat in the window and one on the sofa. */
function catRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2;
  pen.put("gv-cat-tree-teal", 0.95, 0.75); pen.hang("gv-window-cat-white", x + 0.4); pen.hang("gv-clock-cat-black", w - 0.55); pen.put("gv-small-tulips-white", w - 0.5, 0.4);
  pen.put("gv-sofa-three-cat-teal", x, 2.5); for (const side of [-1, 1] as const) pen.put("gv-armchair-round-coral", x + side * 1.75, TALK_Z + 0.2, side < 0 ? 1 : 3);
  pen.rug(["plush", "#c4572f"], x, TALK_Z + 0.1, 2.3, 2.1, { shape: "round" }); pen.put("gv-coffee-table-round-honey", x, TALK_Z + 0.1);
  laden(pen, "west", "gv-bookshelf-low-honey", 5.8, ["gv-photo-frame-cat-walnut", "gv-vase-daisy-jar-coral"]); pen.put("gv-rug-cat-ginger", 1.05, 7.8);
  pen.put("gv-pet-toys", w - 0.6, 5.8); pen.put("gv-cat-stretching-tuxedo", w - 0.9, 6.6); pen.put("gv-pet-bowls-coral", w - 0.8, 7.4); pen.put("gv-cat-bed-coral", w - 0.7, 8.3);
  if (w > WIDE_M) { pen.put("gv-monstera-teal", w - 0.7, 1.7); pen.put("gv-lamp-floor-mustard", 0.5, 2.6); }
  pen.hang("gv-poster-nap-coral", 3.8, "west"); pen.hang("gv-picture-cat-honey", 5, "east");
}

/** The winter garden: a swing between hanging chairs, on a round lawn. */
function gardenRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2;
  pen.rug(["grass"], x, TALK_Z - 0.3, 4.4, 4.2, { shape: "round" });
  pen.hang("gv-window-balcony-white", x); pen.hang("gv-hanging-fern-cream", 0.8); pen.hang("gv-hanging-flowers-cream", w - 0.8);
  pen.put("gv-bench-swing-coral", x, 2.3); for (const side of [-1, 1] as const) pen.put("gv-cocoon-chair-mustard", x + side * 1.8, TALK_Z + 0.4, side < 0 ? 1 : 3);
  pen.on(pen.put("gv-side-table-stump-oak", x, TALK_Z + 0.4), "gv-drink-juice-orange"); pen.put("gv-flowers-daisies-white", x - 0.9, 5.3); pen.put("gv-flowers-meadow", x + 1, 5.4);
  pen.put("gv-weeping-fig-white", 0.7, 0.8); pen.put("gv-parrot-scarlet", w - 0.6, 1.2);
  pen.put("gv-monstera-white", 0.7, 6.8); pen.put("gv-fern-teal", 0.65, 8.3); pen.put("gv-small-lavender-white", 1.45, 8.5); pen.put("gv-mushrooms", w - 0.75, 6.3); pen.put("gv-watering-can-coral", w - 0.8, 7.2); pen.put("gv-lotus-jar-blue", w - 0.65, 8.2);
  pen.put("gv-stepping-stones", x, 7.3, 1); if (w > WIDE_M) { pen.put("gv-calathea-white", 0.6, 2.4); pen.put("gv-anthurium-white", w - 0.5, 2.8); }
  pen.hang("gv-wall-pots-oak", 3, "west"); pen.hang("gv-wall-planter-oak", 3, "east"); pen.hang("gv-hanging-ivy-coral", 6, "west");
}

/** The lantern room: red paper lanterns, elephants, a low table and cushions. */
function lanternRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2;
  pen.put("gv-chinese-lanterns", 1.25, 0.6); pen.hang("gv-picture-elephants-gold", w - 0.9); laden(pen, "north", "gv-sideboard-walnut", w - 1.3, ["gv-orchid-violet", "gv-candle-set-coral"]);
  pen.put("gv-rug-border-large-plum", x, TALK_Z - 0.1); pen.put("gv-coffee-table-tray-walnut", x, TALK_Z, 1);
  pen.put("gv-sofa-wood-mustard", x, 2.4); for (const side of [-1, 1] as const) pen.put("gv-tatami-seat-mustard", x + side * 1.75, TALK_Z + 0.2, side < 0 ? 1 : 3);
  pen.put("gv-floor-cushion-mustard", x, TALK_Z + 1.5);
  pen.put("gv-elephant-toy-blue", 0.95, 6.8); pen.put("gv-calathea-clay", 0.65, 8.3); pen.put("gv-long-drum-coral", w - 0.55, 6.2); pen.put("gv-ranat-walnut", w - 0.5, 7.7, 3);
  if (w > WIDE_M) { pen.put("gv-lamp-column-walnut", 0.45, 2.2); pen.put("gv-lamp-column-walnut", w - 0.45, 2.2); }
  pen.hang("gv-picture-temple-gold", 4.1, "west"); pen.hang("gv-picture-floating-market-gold", 4.1, "east");
}

/** The beach: sand, a palm tree, surfboards and deck chairs. */
function beachRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2;
  pen.rug(["sand"], x, 4.1, w - 0.5, 7.6); pen.put("gv-tree-coconut-green", 1.5, 1.1);
  pen.hang("gv-surfboard-stripes-coral", w - 0.45); pen.hang("gv-surfboard-flowers-navy", w - 1.3);
  for (const side of [-0.65, 0.65]) pen.put("gv-deck-chair-coral", x + side, 2.5); for (const side of [-1, 1] as const) pen.put("gv-papasan-chair-teal", x + side * 1.75, TALK_Z + 0.5, side < 0 ? 1 : 3);
  pen.on(pen.put("gv-side-table-basket-honey", x, TALK_Z + 0.4), "gv-drink-coconut");
  pen.put("gv-sand-pagoda", 1.1, 7.15); pen.put("gv-rubber-duck-giant-yellow", w - 0.7, 8.1); pen.put("gv-bottle-crate-teal", w - 0.6, 6.7);
  if (w > WIDE_M) { pen.put("gv-areca-palm-basket", w - 0.9, 1.9); pen.put("gv-message-bottle-sea", 0.95, 2.6); }
  pen.hang("gv-poster-beach-coral", 4, "west"); pen.hang("gv-picture-sea-white", 4, "east");
}

/** Grandmother's room: a tall clock, a rocking chair and knitting. */
function clockRoom(pen: RoomPen): void {
  const w = pen.width, x = w / 2;
  pen.against("north", "gv-floor-clock-walnut", 0.6); pen.hang("gv-window-curtained-mustard", x); laden(pen, "north", "gv-chest-of-drawers-walnut", w - 0.9, ["gv-vase-tulips-yellow", "gv-photo-frame-hills-walnut"]);
  pen.put("gv-rug-patchwork-plum", x, TALK_Z); pen.put("gv-sofa-two-mustard", x, 2.2); pen.on(pen.put("gv-coffee-table-round-walnut", x, TALK_Z + 0.3), "gv-drink-teapot-coral", 0, 0.2);
  pen.put("gv-rocking-chair-walnut", x - 1.75, TALK_Z + 0.1, 1); pen.put("gv-armchair-coral", x + 1.75, TALK_Z + 0.2, 3); pen.put("gv-knitting-basket-teal", x - 1.9, 5.6);
  laden(pen, "west", "gv-sideboard-walnut", 7, ["gv-radio-teal", "gv-music-box-plum"]); pen.put("gv-heater-cream", w - 0.35, 5.8, 3); pen.put("gv-peace-lily-clay", w - 0.6, 7); pen.put("gv-cat-bed-mustard", w - 0.7, 8.3);
  if (w > WIDE_M) { pen.put("gv-lamp-floor-mustard", w - 0.5, 1.9); pen.put("gv-fern-clay", 0.6, 1.9); }
  pen.hang("gv-tapestry-quilt-rose", 4, "west"); pen.hang("gv-photo-wall-walnut", 4, "east"); pen.hang("gv-clock-cuckoo-walnut", 6, "west");
}

type Scene = { look: ShellLook; room(pen: RoomPen): void; door: DoorColour; garden: DoorGarden };
/** The open fire and the dog belong to the lounge, so that nobody takes one of these rooms for it. */
const SCENES: readonly Scene[] = [
  { room: clockRoom, door: "plum", look: { floor: ["carpet", "#3f706d"], wall: ["stripes", "#63418a"], outside: ["siding", "#7f5ca4"] }, garden: [["gv-bush-hydrangea-violet"], ["gv-bird-bath"], ["gv-flowers-lavender"]] },
  { room: catRoom, door: "teal", look: { floor: ["planks", "#d3a86c"], wall: ["dots", "#d98d24"], outside: ["siding", "#e0a13a"] }, garden: [["gv-bush-flowers-yellow"], ["gv-cat-sitting-tuxedo"], ["gv-flowers-daisies-yellow"]] },
  { room: gardenRoom, door: "moss", look: { floor: ["terrazzo", "#d8c7a8"], wall: ["leaves", "#4d8a40"], outside: ["siding", "#6fa65c"] }, garden: [["gv-lotus-jar-green"], ["gv-bush-hydrangea-white"], ["gv-flowers-meadow"]] },
  { room: lanternRoom, door: "coral", look: { floor: ["planks", "#94603a"], wall: ["plaster", "#8f2f3c"], outside: ["siding", "#a13f48"] }, garden: [["gv-bush-hibiscus-red"], ["gv-lotus-jar-brown"], ["gv-flowers-marigolds-orange"]] },
  { room: beachRoom, door: "navy", look: { floor: ["planks", "#c99a62"], wall: ["wood", "#2f7dab"], outside: ["siding", "#5aa7c9"] }, garden: [["gv-bush-hibiscus-yellow"], ["gv-rocks-small"], ["gv-flowers-daisies-white"]] },
  { room: rainRoom, door: "navy", look: { floor: ["planks", "#a87443"], wall: ["wainscot", "#2c4f86"], outside: ["siding", "#466aa3"] }, garden: [["gv-bush-hydrangea-blue"], ["gv-frog-prince"], ["gv-flowers-daisies-white"]] },
];

/** Soft seats for two to four people who want to talk alone. Each room has its own landmark and colours. */
export const TALK_ROOM: PlaceDesign = {
  id: "talk-room", name: { en: "Private talk", th: "ห้องคุยส่วนตัว" }, kind: "meeting", colour: "#7fc4a9", minWidth: 5.6, maxWidth: 7.5,
  looks: SCENES.map(({ look }) => look),
  draw(pen, { look, doorX }) { const { room, garden, door } = SCENES[look]!; room(pen); entrance(pen, doorX, "talk", door); doorGarden(pen, doorX, garden); },
};
