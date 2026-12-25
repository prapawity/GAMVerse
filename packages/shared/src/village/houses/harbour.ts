import type { HouseDesign } from "../designTypes.js";
import { lay, tableWithSeats } from "../scenes.js";
import { aisleScene, people, tableSeats, type AisleScene } from "./aisleScenes.js";
import { drawYard, frontGarden, gateway, type FrontGarden, type YardThings } from "./gardens.js";
import { cornerThings, southCorners } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { dress, type Portrait } from "./portrait.js";

const TREATS = ["gv-drink-coffee-navy", "gv-drink-mug-cream", "gv-drink-coffee-to-go-coral", "gv-food-sandwich"];

const NORTH: readonly Portrait[] = [
  // Plans the routes; the next one is already on the globe.
  { desk: "gv-desk-dressed-2-white", at: 1, chair: "gv-chair-task-coral", wall: [["gv-picture-world-map-white", 1.25]], tall: [["gv-filing-cabinet-2-cream", 2.45, "gv-globe"]] },
  // Talks to ports on three continents.
  { desk: "gv-desk-dressed-4-birch", at: 2.05, chair: "gv-chair-task-cream", wall: [["gv-clock-world-white", 1.7]], tall: [["gv-snake-plant-white", 0.45]], near: [["gv-rubber-plant-white", 0.6, 1.3]] },
  // Knows every fish by its name.
  { desk: "gv-desk-dressed-1-white", at: 0.95, chair: "gv-chair-task-mustard", wall: [["gv-picture-whale-white", 0.95]], tall: [["gv-side-table-white", 2.35, "gv-fish-bowl-goldfish"]] },
  // Builds ships, first on paper and then in bottles.
  { desk: "gv-desk-drawing-white", at: 2.05, chair: "gv-stool-drafting-coral", wall: [["gv-picture-blueprint-white", 2.05]], tall: [["gv-filing-cabinet-2-coral", 0.6, "gv-ship-in-bottle-navy"]] },
  // Went to sea for thirty years and writes the book about it.
  { desk: "gv-desk-bureau-birch", at: 0.95, chair: "gv-chair-boss-ivory", wall: [["gv-picture-sea-white", 2.2]], tall: [["gv-side-table-birch", 2.35, "gv-ship-in-bottle-coral"]] },
  // Measures wind and waves.
  { desk: "gv-desk-coder-white", at: 2.05, chair: "gv-chair-mesh-coral", wall: [["gv-window-round-white", 0.75]], near: [["gv-telescope-white", 0.6, 1.3]] },
  // Photographs what comes into the harbour.
  { desk: "gv-desk-artist-birch", at: 0.95, chair: "gv-chair-task-cream", wall: [["gv-travel-photos-cream", 1.5]], tall: [["gv-side-table-birch", 2.4, "gv-camera-coral"]] },
  // Counts the freight.
  { desk: "gv-desk-ledger-white", at: 2.05, chair: "gv-chair-task-mustard", wall: [["gv-calendar-coral", 2.05]], tall: [["gv-filing-cabinet-4-cream", 0.6]] },
];
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-1-birch", at: 0.95, chair: "gv-chair-task-cream", low: [["gv-suitcases-coral", 1.05]], near: [["gv-lamp-floor-cream", 2.35, 0.5]] },
  { desk: "gv-desk-dressed-3-white", at: 2.05, chair: "gv-chair-mesh-coral", low: [["gv-shelf-binders-low-white", 1.98, "gv-ship-in-bottle-mustard"]], near: [["gv-dog-sleeping-golden", 0.64, 0.75]] },
  { desk: "gv-desk-artist-white", at: 0.95, chair: "gv-chair-task-mustard", low: [["gv-planter-long-snake-white", 1.02]], near: [["gv-easel-sunset", 2.35, 0.8]] },
  { desk: "gv-desk-dressed-2-birch", at: 2.05, chair: "gv-chair-task-coral", low: [["gv-bookshelf-low-birch", 1.95, "gv-globe", "gv-book-stack-cool"]], near: [["gv-monstera-white", 0.65, 0.8]] },
  { desk: "gv-desk-dressed-4-white", at: 0.95, chair: "gv-chair-task-hoodie-cream", low: [["gv-archive-boxes-white", 1.0]], near: [["gv-rubber-plant-white", 2.4, 0.7]] },
  { desk: "gv-desk-coder-birch", at: 2.05, chair: "gv-chair-task-mustard", low: [["gv-planter-long-mixed-white", 1.98]], near: [["gv-lamp-floor-coral", 0.6, 0.5]] },
  { desk: "gv-desk-plants-white", at: 0.95, chair: "gv-chair-task-coral", low: [["gv-bookshelf-low-white", 1.02, "gv-camera-coral"]], near: [["gv-snake-plant-white", 2.4, 0.6]] },
  { desk: "gv-desk-ledger-birch", at: 2.05, chair: "gv-chair-task-cream", low: [["gv-shelf-binders-low-birch", 1.98]], near: [["gv-guitar-acoustic-honey", 0.5, 0.6]] },
];

/** A basin with a boat that belongs to the team, and a jetty to it. */
const FRONT: FrontGarden = {
  ground: ["sand", "#dfc07c"],
  landmark: { width: 3.6, draw(pen, x) { pen.rug(["water"], x + 1.75, 1.15, 3.4, 2.1); pen.put("gv-rowing-boat-red", x + 1.8, 1.15); } },
  beside: [["gv-lotus-jar-blue", 0.7, 0.7], ["gv-bush-hydrangea-blue", 0.75, 1.75]],
  scenes: [
    [["gv-deck-chair-coral", 0.85, 1.1, 1], ["gv-side-table-honey", 1.95, 0.9], ["gv-reeds", 2.1, 1.9]],
    [["gv-bush-hydrangea-blue", 0.8, 0.8], ["gv-rocks-small", 1.95, 1.6]],
    [["gv-bench-park-white", 1.35, 0.75], ["gv-flowers-daisies-white", 1.35, 1.8]],
    [["gv-bicycle-navy", 1.35, 0.75], ["gv-flowers-lavender", 1.3, 1.85]],
  ],
};
const WALLS: WallThings = { pictures: ["gv-picture-whale-white", "gv-window-round-white", "gv-board-cork-white"], north: ["gv-shelf-binders-low-white", "gv-aquarium-large-white", "gv-bookshelf-low-white"],
  south: ["gv-planter-long-mixed-white", "gv-bookshelf-low-white", "gv-planter-long-snake-white"], spare: [["gv-armchair-coral", 0.9, 1.5, 1], ["gv-coffee-table-trunk-red", 2.2, 1.5]] };
const MIDDLE: AisleScene = { runner: "gv-runner-boardwalk", picture: "gv-floor-compass-blue", group: [["gv-pouf-knitted-coral", -1.28, 0.75], ["gv-coffee-table-trunk-red", 0, 0.75], ["gv-pouf-knitted-mustard", 1.28, 0.75]] };
const YARD: YardThings = { ground: ["sand", "#dfc07c"], west: [["gv-rocks-small", 0.7, 0.8], ["gv-reeds", 0.75, 2.3]], east: [["gv-deck-chair-coral", 0.75, 0.9, 3], ["gv-bush-hydrangea-blue", 0.7, 2.3]],
  deck: [["gv-deck-chair-coral", 0.8, 1.1], ["gv-side-table-honey", 1.75, 1.0], ["gv-deck-chair-mustard", 2.7, 1.1], ["gv-areca-palm-white", 4.1, 0.95]] };

/** A shipping office with a deck over the water. A sailing boat stands beside the team's table; the second look has a lighthouse. */
export const HARBOUR_HOUSE: HouseDesign = {
  id: "harbour", name: { en: "Harbour house", th: "บ้านท่าเรือ" },
  looks: [
    { form: "step", colour: "#2f6da8", carpet: "#c04a38", shell: { floor: ["planks", "#1f4f73"], wall: ["wainscot", "#3a7fb8"], outside: ["siding", "#e9eef0"] } },
    { form: "middle", colour: "#cf5f47", carpet: "#2f6d92", shell: { floor: ["planks", "#1d5358"], wall: ["wainscot", "#cc5a43"], outside: ["siding", "#d96f55"] } },
  ],
  place: people(NORTH, SOUTH, TREATS),
  middle(pen, middle) { aisleScene(pen, middle, MIDDLE); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, { people: count, look, style: { carpet } }) {
    const { deep } = corner, x = pen.width / 2, z = deep ? 3.75 : 3.3;
    if (look) { pen.put("gv-lighthouse-red", 0.95, 0.85); pen.against("north", "gv-aquarium-large-white", 3.6); pen.hang("gv-board-cork-white", 3.6); }
    else { pen.against("north", "gv-sailing-boat-blue", 1.45, 0.1); pen.hang("gv-wall-tv-chart", 3.98); pen.against("north", "gv-bookshelf-low-white", 3.98); }
    pen.rug(["plush", carpet], x, z, 4.4, 3.3);
    lay(pen, tableWithSeats(pen, "gv-table-meeting-6-white", x, z, ["gv-chair-visitor-cream", "gv-chair-visitor-mustard"], tableSeats(count, deep)), [["gv-sheet-sea-chart", 0, 0.05], ["gv-globe", -1.05, -0.3], ["gv-laptop-open-silver", 1, 0.2], ["gv-drink-coffee-navy", 0.95, -0.4]]);
    if (!deep) { southCorners(pen, corner, () => { dress(pen, pen.put("gv-kitchen-counter-white", 4.65, 5.28), ["gv-coffee-machine-coral"]); }); return; }
    dress(pen, pen.put("gv-kitchen-counter-wide-white", 4.1, 6.5), ["gv-coffee-machine-coral", "gv-food-fruit-bowl"]);
    cornerThings(pen, corner, [["gv-armchair-coral", 4.55, 7.9, 3], ["gv-coat-rack-white", 0.9, 6.5], ["gv-snake-plant-white", 0.45, 7.7]]);
  },
  front: (pen, front) => frontGarden(pen, front, FRONT),
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way) => gateway(pen, way, { gate: "gv-gate-harbour-blue", mat: "gv-doormat-plain-navy", light: "gv-path-light-coral" }),
};
