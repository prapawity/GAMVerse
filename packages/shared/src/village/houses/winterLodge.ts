import type { HouseDesign } from "../designTypes.js";
import { aisleScene, people, repaint, type AisleScene } from "./aisleScenes.js";
import { drawYard, frontGarden, gateway, type FrontGarden, type YardThings } from "./gardens.js";
import { alongWalls, type WallThings } from "./middles.js";
import type { Loose, Portrait } from "./portrait.js";
import { teamCorner } from "./teamCorner.js";

const TREATS = ["gv-drink-coffee-coral", "gv-drink-mug-cream", "gv-food-cookies", "gv-drink-coffee-navy"];

const NORTH: readonly Portrait[] = [
  // Reads the weather in the snow outside.
  { desk: "gv-desk-dressed-1-walnut", at: 0.95, chair: "gv-chair-office-navy", wall: [["gv-window-snow-white", 0.95]], tall: [["gv-filing-cabinet-2-navy", 2.42, "gv-snow-globe-coral"]] },
  // Plans tours in the mountains.
  { desk: "gv-desk-dressed-3-walnut", at: 2.05, chair: "gv-chair-boss-wine", wall: [["gv-picture-mountains-gold", 1.9]], tall: [["gv-bookshelf-narrow-1-walnut", 0.62]] },
  // Leads the team, with a dog that knows everybody.
  { desk: "gv-desk-bureau-walnut", at: 0.95, chair: "gv-chair-boss-wine", wall: [["gv-lamp-wall-lantern-gold", 2.35]], near: [["gv-dog-sleeping-brown", 2.32, 1.5]] },
  // Draws houses for cold places.
  { desk: "gv-desk-dressed-2-walnut", at: 2.05, chair: "gv-chair-office-navy", wall: [["gv-picture-blueprint-walnut", 1.95]], tall: [["gv-side-table-walnut", 0.6, "gv-lamp-table-ceramic-coral"]] },
  // Talks to customers all day.
  { desk: "gv-desk-dressed-4-walnut", at: 0.95, chair: "gv-chair-office-navy", wall: [["gv-photo-wall-walnut", 1.45]], near: [["gv-rubber-plant-clay", 2.4, 0.7]] },
  // Counts and is never wrong.
  { desk: "gv-desk-ledger-walnut", at: 2.05, chair: "gv-chair-boss-night", wall: [["gv-clock-round-navy", 2.05]], tall: [["gv-filing-cabinet-4-navy", 0.6]] },
  // Programs in a warm hood.
  { desk: "gv-desk-coder-walnut", at: 0.95, chair: "gv-chair-task-hoodie-navy", wall: [["gv-window-snow-white", 2.2]], near: [["gv-weeping-fig-clay", 2.38, 0.7]] },
  // Writes the news of the company.
  { desk: "gv-desk-writing-walnut", at: 2.05, chair: "gv-chair-boss-wine", wall: [["gv-board-cork-walnut", 1.6]], tall: [["gv-side-table-walnut", 0.6, "gv-gramophone-coral"]] },
];
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-4-walnut", at: 0.95, chair: "gv-chair-office-navy", low: [["gv-shelf-binders-low-walnut", 0.98, "gv-snow-globe-honey", "gv-lamp-table-ceramic-coral"]], near: [["gv-lamp-floor-coral", 2.35, 0.5]] },
  { desk: "gv-desk-dressed-1-walnut", at: 2.05, chair: "gv-chair-boss-wine", low: [["gv-planter-long-mixed-walnut", 1.98]], near: [["gv-dog-sleeping-golden", 0.64, 0.75]] },
  { desk: "gv-desk-artist-walnut", at: 0.95, chair: "gv-chair-boss-ocean", low: [["gv-bookshelf-low-walnut", 1.02, "gv-lamp-table-ceramic-coral", "gv-book-stack-warm"]], near: [["gv-dried-pampas-natural", 2.35, 0.5]] },
  { desk: "gv-desk-dressed-3-walnut", at: 2.05, chair: "gv-chair-boss-wine", low: [["gv-archive-boxes-kraft", 1.95]], near: [["gv-guitar-acoustic-walnut", 0.55, 0.55]] },
  { desk: "gv-desk-ledger-walnut", at: 0.95, chair: "gv-chair-office-navy", low: [["gv-planter-long-snake-walnut", 1.02]], near: [["gv-knitting-basket-coral", 2.4, 0.7]] },
  { desk: "gv-desk-coder-walnut", at: 2.05, chair: "gv-chair-task-hoodie-navy", low: [["gv-shelf-binders-low-walnut", 1.98, "gv-radio-coral"]], near: [["gv-rubber-plant-clay", 0.6, 0.7]] },
  { desk: "gv-desk-dressed-2-walnut", at: 0.95, chair: "gv-chair-boss-wine", low: [["gv-bookshelf-low-walnut", 1.02, "gv-photo-frame-hills-oak", "gv-snow-globe-teal"]], near: [["gv-lamp-floor-navy", 2.35, 0.5]] },
  { desk: "gv-desk-plants-walnut", at: 2.05, chair: "gv-chair-office-navy", low: [["gv-planter-long-mixed-walnut", 1.98]], near: [["gv-fern-clay", 0.65, 0.8]] },
];
/** In the second look everything that was dark is light. */
const LIGHT = { walnut: "birch", navy: "cream", wine: "ivory", ocean: "ivory", night: "ivory" };
const FIRST = people(NORTH, SOUTH, TREATS), SECOND = people(repaint(NORTH, LIGHT), repaint(SOUTH, LIGHT), TREATS);

/** Snow lies before the house: a fire to sit at, and in the second look a sleigh. */
const FRONT: FrontGarden = {
  ground: ["sand", "#e6edf3"],
  landmark: { width: 3.6, draw(pen, x) { pen.put("gv-campfire", x + 1.8, 0.95); pen.put("gv-fallen-log", x + 1.8, 2); } },
  beside: [["gv-log-basket-walnut", 0.75, 0.5], ["gv-bush-round-red", 0.72, 1.75]],
  scenes: [
    [["gv-bench-park-walnut", 1.35, 0.75], ["gv-flowers-roses-red", 1.35, 1.85]],
    [["gv-bush-berries-red", 1.35, 0.75], ["gv-stone-lantern", 1.35, 1.9]],
    [["gv-tree-stump", 0.75, 0.72], ["gv-log-basket-walnut", 2.08, 0.6], ["gv-bush-berries-blue", 1.5, 1.83]],
    [["gv-rocks-small", 0.9, 0.8], ["gv-bush-berries-blue", 1.5, 1.8]],
  ],
};
const FRONT_FEAST: FrontGarden = { ...FRONT, landmark: { width: 3.1, draw(pen, x) { pen.put("gv-sleigh-red", x + 1.6, 1.3); } }, beside: [["gv-snowman-red", 0.7, 1.9]], scenes: [FRONT.scenes[0]!, [["gv-snowman-teal", 0.75, 1.88], ["gv-gift-pile-mixed", 1.85, 0.66]], FRONT.scenes[1]!] };
const WALLS: WallThings = { pictures: ["gv-window-snow-white", "gv-picture-mountains-gold", "gv-board-cork-walnut"], north: ["gv-shelf-binders-low-walnut", "gv-planter-long-mixed-walnut", "gv-bookshelf-low-walnut"],
  south: ["gv-planter-long-mixed-walnut", "gv-bookshelf-low-walnut", "gv-planter-long-snake-walnut"], spare: [["gv-armchair-coral", 0.9, 1.5, 1], ["gv-coffee-table-walnut", 2.2, 1.5]] };
const MIDDLE: AisleScene = { runner: "gv-runner-snow-red", picture: "gv-floor-snow-red", group: [["gv-pouf-knitted-coral", -1.28, 0.75], ["gv-coffee-table-walnut", 0, 0.75], ["gv-pouf-knitted-navy", 1.28, 0.75]] };
/** What the team works on, on its table. */
const WORK: readonly Loose[] = [["gv-sheet-mountains", 0.1, 0.05], ["gv-laptop-open-rose", -1.1, 0.25], ["gv-food-cookies", -1.05, -0.35], ["gv-drink-teapot-coral", 1.15, -0.1]];
const YARD: YardThings = { ground: ["sand", "#e6edf3"], west: [["gv-bush-berries-red", 0.65, 1, 1], ["gv-stone-lantern", 0.65, 2.5]], east: [["gv-bush-berries-red", 0.65, 1, 1], ["gv-stone-lantern", 0.65, 2.5]],
  deck: [["gv-bench-park-walnut", 1.2, 0.6], ["gv-log-basket-walnut", 3.4, 0.5]] };

/** A mountain lodge to work in: dark desks on floor boards as pale as ice, and a stone hearth up to the roof. The second look is the same house before the new year. */
export const WINTER_LODGE_HOUSE: HouseDesign = {
  id: "winter-lodge", name: { en: "Winter lodge", th: "กระท่อมฤดูหนาว" },
  looks: [
    { form: "row", colour: "#b03a34", carpet: "#8f2f2c", shell: { floor: ["planks", "#d3dce4"], wall: ["wood", "#a83c30"], outside: ["siding", "#b13d35"] } },
    { form: "middle", colour: "#2f5f8f", carpet: "#8f2f2c", shell: { floor: ["planks", "#414e60"], wall: ["wood", "#2f5f8f"], outside: ["siding", "#356a9c"] } },
  ],
  place: (pen, place, house) => (house.look ? SECOND : FIRST)(pen, place, house),
  middle(pen, middle, { look }) { aisleScene(pen, middle, look ? { ...MIDDLE, runner: "gv-runner-snow-blue", picture: "gv-floor-snow-blue" } : MIDDLE); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, house) {
    const wood = house.look ? "birch" : "walnut";
    teamCorner(pen, corner, house, {
      landmark: () => { if (house.look) pen.put("gv-christmas-tree-red", 0.98, 0.95); else pen.against("north", "gv-stone-hearth-coral", 1.45); },
      shelf: `gv-shelf-binders-low-${wood}`, kitchen: "walnut", coffee: "gv-coffee-machine-coral", table: "gv-table-meeting-6-birch", chairs: ["gv-chair-visitor-cream", "gv-chair-visitor-mustard"],
      work: WORK, things: [["gv-armchair-coral", 4.55, 7.9, 3], ["gv-coat-rack-walnut", 0.9, 6.5], ["gv-monstera-clay", 0.75, 8]],
    });
  },
  front: (pen, front, { look }) => frontGarden(pen, front, look ? FRONT_FEAST : FRONT),
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way, { look }) => gateway(pen, way, { gate: look ? "gv-gate-snow-blue" : "gv-gate-snow-red", mat: "gv-doormat-plain-coral", light: "gv-path-lantern-coral" }),
};
