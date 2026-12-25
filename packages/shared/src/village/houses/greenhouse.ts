import type { HouseDesign } from "../designTypes.js";
import { aisleScene, people, type AisleScene } from "./aisleScenes.js";
import { drawYard, frontGarden, gateway, type FrontGarden, type YardThings } from "./gardens.js";
import { alongWalls, type WallThings } from "./middles.js";
import type { Loose, Portrait } from "./portrait.js";
import { teamCorner } from "./teamCorner.js";

const TREATS = ["gv-drink-coffee-teal", "gv-drink-mug-cream", "gv-small-happy-cactus-clay", "gv-drink-water-bottle"];

const NORTH: readonly Portrait[] = [
  // Plans the gardens of other people.
  { desk: "gv-desk-drawing-white", at: 0.95, chair: "gv-stool-drafting-mustard", wall: [["gv-hanging-ivy-coral", 2.35]], tall: [["gv-filing-cabinet-2-cream", 2.4, "gv-small-lavender-teal"]] },
  // The botanist writes down what grew.
  { desk: "gv-desk-dressed-3-white", at: 1.95, chair: "gv-chair-office-cream", wall: [["gv-picture-leaf-white", 0.5]], tall: [["gv-pothos-stand-clay", 0.48]] },
  // Paints what is in flower.
  { desk: "gv-desk-artist-white", at: 0.95, chair: "gv-chair-office-rose", wall: [["gv-picture-cherry-white", 0.95]], near: [["gv-easel-flowers", 2.4, 1.3]] },
  // Writes a letter about roses every week.
  { desk: "gv-desk-bureau-white", at: 2.05, chair: "gv-chair-boss-ivory", tall: [["gv-side-table-white", 0.6, "gv-orchid-pink"]] },
  // Keeps the calendar of seeds.
  { desk: "gv-desk-dressed-4-white", at: 0.95, chair: "gv-chair-office-mustard", wall: [["gv-calendar-coral", 0.95], ["gv-hanging-fern-cream", 2.35]], tall: [["gv-shelf-ladder-white", 2.38]] },
  // Programs the water for the plants.
  { desk: "gv-desk-coder-white", at: 2.05, chair: "gv-chair-office-rose", tall: [["gv-snake-plant-clay", 0.45]], near: [["gv-calathea-clay", 0.65, 1.3]] },
  // Little plants everywhere, even between the keys.
  { desk: "gv-desk-plants-white", at: 0.95, chair: "gv-chair-office-cream", wall: [["gv-wall-planter-white", 1.05]], near: [["gv-monstera-clay", 2.3, 0.75]] },
  { desk: "gv-desk-dressed-2-white", at: 2.05, chair: "gv-chair-office-mustard", wall: [["gv-board-cork-white", 1.9]], tall: [["gv-filing-cabinet-4-cream", 0.6]] },
];
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-1-white", at: 0.95, chair: "gv-chair-office-mustard", low: [["gv-planter-long-lavender-white", 1.02]], near: [["gv-money-tree-clay", 2.35, 0.75]] },
  { desk: "gv-desk-plants-white", at: 2.05, chair: "gv-chair-office-rose", low: [["gv-bookshelf-low-white", 1.98, "gv-small-lavender-teal", "gv-orchid-pink"]], near: [["gv-peace-lily-clay", 0.6, 0.65]] },
  { desk: "gv-desk-dressed-2-white", at: 0.95, chair: "gv-chair-office-cream", low: [["gv-shelf-binders-low-white", 1.0, "gv-small-tulips-clay"]], near: [["gv-lamp-floor-cream", 2.35, 0.5]] },
  { desk: "gv-desk-artist-white", at: 2.05, chair: "gv-chair-office-rose", low: [["gv-planter-long-mixed-white", 1.98]], near: [["gv-dog-sleeping-golden", 0.64, 0.75]] },
  { desk: "gv-desk-dressed-3-white", at: 0.95, chair: "gv-chair-visitor-mustard", low: [["gv-archive-boxes-white", 1.0]], near: [["gv-fern-clay", 2.35, 0.8]] },
  { desk: "gv-desk-ledger-white", at: 2.05, chair: "gv-chair-office-cream", low: [["gv-planter-long-snake-white", 1.98]], near: [["gv-croton-clay", 0.62, 0.7]] },
  { desk: "gv-desk-coder-white", at: 0.95, chair: "gv-chair-office-mustard", low: [["gv-bookshelf-low-white", 1.02, "gv-small-tulips-teal", "gv-small-snake-plant-clay"]], near: [["gv-snake-plant-clay", 2.4, 0.6]] },
  { desk: "gv-desk-dressed-4-white", at: 2.05, chair: "gv-chair-office-rose", low: [["gv-planter-long-lavender-white", 1.98]], near: [["gv-lamp-floor-moss", 0.6, 0.5]] },
];

const FRONT: FrontGarden = {
  ground: ["gravel", "#cdbf9f"],
  landmark: { width: 2.8, draw(pen, x) { pen.put("gv-flower-cart-teal", x + 1.4, 1.85); } },
  beside: [["gv-bush-hydrangea-pink", 0.75, 0.75], ["gv-flowers-lavender", 0.85, 1.85]],
  scenes: [
    [["gv-vegetable-bed-white", 1.35, 0.8], ["gv-flowers-meadow", 1.35, 1.9]],
    [["gv-bush-hydrangea-pink", 0.8, 0.8], ["gv-bird-bath", 2.1, 0.9], ["gv-flowers-lavender", 1.3, 1.9]],
    [["gv-bench-park-white", 1.35, 0.7], ["gv-flowers-roses-pink", 1.35, 1.8]],
    [["gv-crop-bed-strawberries", 1.35, 1.1]],
  ],
};
/** The first house has a pond with lotus flowers, the second one a cart that brings the harvest. */
const FRONT_POND: FrontGarden = { ...FRONT, landmark: { width: 3.4, draw(pen, x) { pen.rug(["water"], x + 1.65, 1.2, 3.2, 2); pen.put("gv-lotus-pink", x + 0.95, 0.85); pen.put("gv-lily-pads", x + 2.3, 1.7); pen.put("gv-lotus-white", x + 2.45, 0.8); } } };
const WALLS: WallThings = { pictures: ["gv-hanging-ivy-mustard", "gv-board-cork-white", "gv-hanging-pearls-coral"], north: ["gv-planter-long-mixed-white", "gv-bookshelf-low-white", "gv-planter-long-lavender-white"],
  south: ["gv-planter-long-lavender-white", "gv-bookshelf-low-white", "gv-planter-long-snake-white"], spare: [["gv-monstera-clay", 0.9, 1.4], ["gv-fern-clay", 2.2, 1.5]] };
const MIDDLE: AisleScene = { runner: "gv-runner-moss", picture: "gv-floor-flower-moss", group: [["gv-pouf-knitted-cream", -1.28, 0.75], ["gv-coffee-table-white", 0, 0.75], ["gv-pouf-knitted-mustard", 1.28, 0.75]] };
/** What the team works on, on its table. */
const WORK: readonly Loose[] = [["gv-sheet-garden-plan", -0.1, 0.05], ["gv-laptop-open-teal", 1.1, 0.2], ["gv-small-tulips-clay", -1.2, -0.2], ["gv-drink-teapot-teal", 1.05, -0.4]];
const YARD: YardThings = { ground: ["gravel", "#cdbf9f"], west: [["gv-bush-hydrangea-pink", 0.7, 0.75], ["gv-bird-bath", 0.7, 2.2]], east: [["gv-bush-hydrangea-pink", 0.7, 0.75], ["gv-lotus-jar-green", 0.7, 2.2]],
  deck: [["gv-vegetable-bed-white", 1.2, 0.7], ["gv-bench-park-white", 3.6, 0.5]] };

/** Glass walls, white desks on dark stone, and a tree in flower beside the team's table. */
export const GREENHOUSE_HOUSE: HouseDesign = {
  id: "greenhouse", name: { en: "Greenhouse studio", th: "สตูดิโอเรือนกระจก" },
  looks: [
    { form: "middle", colour: "#4c9a63", carpet: "#94405a", shell: { floor: ["slabs", "#4c6040"], wall: ["glass", "#d6ead8"], outside: ["glass", "#d6ead8"] } },
    { form: "islands", colour: "#c0703c", carpet: "#316340", shell: { floor: ["slabs", "#844a30"], wall: ["glass", "#f0d9b8"], outside: ["glass", "#f0d9b8"] } },
  ],
  place: people(NORTH, SOUTH, TREATS),
  middle(pen, middle) { aisleScene(pen, middle, MIDDLE); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, house) {
    pen.rug(["soil"], 1.35, 1.2, 2.5, 2.1, { shape: "round" });
    teamCorner(pen, corner, house, {
      landmark: () => { pen.put(house.look ? "gv-tree-fruit-orange" : "gv-tree-cherry-pink", 1.35, 1.15); },
      shelf: "gv-shelf-binders-low-white", kitchen: "white", coffee: "gv-coffee-machine-teal", table: "gv-table-meeting-6-white", chairs: ["gv-chair-visitor-mustard", "gv-chair-visitor-cream"],
      work: WORK, things: [["gv-armchair-coral", 4.55, 7.9, 3], ["gv-kanban-wheels", 1.15, 6.6], ["gv-croton-clay", 0.65, 7.75]],
    });
  },
  front: (pen, front, { look }) => frontGarden(pen, front, look ? FRONT : FRONT_POND),
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way) => gateway(pen, way, { gate: "gv-rose-arch-white", mat: "gv-doormat-plain-moss", light: "gv-path-lantern-teal" }),
};
