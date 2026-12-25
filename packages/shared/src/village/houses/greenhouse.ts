import type { HouseDesign } from "../designTypes.js";
import { tableWithSeats } from "../scenes.js";
import { drawYard, frontGarden, gateway, type FrontGarden, type YardThings } from "./gardens.js";
import { cornerThings, places, southCorners, teamSeats } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { dress, type Portrait } from "./portrait.js";

const TREATS = ["gv-small-happy-cactus-clay", "gv-drink-coffee-teal", "gv-drink-iced-matcha", "gv-food-macarons", "gv-food-sandwich", "gv-drink-water-bottle"];

const NORTH: readonly Portrait[] = [
  { desk: "gv-desk-plants-white", at: 0.95, chair: "gv-chair-task-moss", wall: [["gv-hanging-ivy-coral", 0.6], ["gv-hanging-fern-cream", 1.65]], tall: [["gv-shelf-ladder-white", 2.38]], near: [["gv-seedling-tray", 2.35, 1.3], ["gv-watering-can-coral", 2.3, 2]] },
  // The botanist looks closely.
  { desk: "gv-science-table-white", at: 1.98, chair: "gv-stool-drafting-moss", wall: [["gv-picture-leaf-white", 0.5], ["gv-green-wall-panel-white", 1.98]], tall: [["gv-pothos-stand-clay", 0.48]], near: [["gv-calathea-clay", 0.6, 1.6]] },
  // Paints what is in flower.
  { desk: "gv-desk-artist-white", at: 0.95, chair: "gv-chair-task-coral", wall: [["gv-wall-planter-white", 1.05]], tall: [["gv-fiddle-leaf-fig-clay", 2.45]], near: [["gv-easel-flowers", 2.3, 1.75]] },
  // Little trees need patience.
  { desk: "gv-desk-round-moss", at: 2.1, chair: "gv-chair-visitor-cream", wall: [["gv-hanging-pearls-cream", 0.6], ["gv-picture-cherry-white", 1.75], ["gv-wreath-lavender", 2.4]], tall: [["gv-filing-cabinet-2-cream", 0.55, "gv-bonsai-teal"]], near: [["gv-snake-plant-clay", 0.5, 1.3], ["gv-turtle", 0.7, 2.1]] },
  { desk: "gv-desk-dressed-4-white", at: 0.95, chair: "gv-chair-mesh-moss", wall: [["gv-moss-panel-white", 1.1]], tall: [["gv-olive-tree-clay", 2.35]], near: [["gv-rabbit-white", 2.4, 1.6]] },
];
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-1-white", at: 0.95, chair: "gv-chair-task-moss", low: [["gv-planter-long-lavender-white", 1.02]], near: [["gv-money-tree-clay", 2.35, 0.7]] },
  { desk: "gv-desk-plants-white", at: 2.05, chair: "gv-chair-task-coral", low: [["gv-bookshelf-low-white", 1.98, "gv-terrarium-brass", "gv-orchid-pink"]], near: [["gv-peace-lily-clay", 0.6, 0.6]] },
  { desk: "gv-desk-dressed-2-white", at: 0.95, chair: "gv-chair-mesh-moss", low: [["gv-planter-long-snake-white", 1.02]], near: [["gv-bird-of-paradise-clay", 2.2, 0.65]] },
  { desk: "gv-desk-artist-white", at: 2.05, chair: "gv-chair-ball-coral", low: [["gv-shelf-binders-low-white", 2.04, "gv-plant-cuttings-honey"]], near: [["gv-cat-bed-moss", 0.62, 0.6], ["gv-small-daisies-clay", 0.6, 1.4]] },
  { desk: "gv-desk-dressed-3-white", at: 0.95, chair: "gv-chair-visitor-moss", low: [["gv-planter-long-mixed-white", 1.02]], near: [["gv-areca-palm-clay", 2.1, 0.8]] },
];

const FRONT: FrontGarden = {
  ground: ["gravel", "#cdbf9f"],
  landmark: { width: 2.8, draw(pen, x) { pen.put("gv-flower-cart-teal", x + 1.4, 1.35); } },
  beside: [["gv-bush-hydrangea-pink", 0.7, 0.75], ["gv-flowers-lavender", 0.72, 1.8]],
  scenes: [
    [["gv-vegetable-bed-white", 1.35, 0.8], ["gv-flowers-meadow", 1.4, 1.85]],
    [["gv-wheelbarrow-coral", 1.2, 0.9], ["gv-flowers-tulips-mixed", 0.95, 1.95], ["gv-watering-can-coral", 2.1, 1.8]],
    [["gv-bush-hydrangea-pink", 0.8, 0.8], ["gv-bird-bath", 2, 1], ["gv-flowers-lavender", 1.2, 1.9]],
    [["gv-beehive", 0.95, 0.9], ["gv-flowers-daisies-white", 1.4, 1.85]],
    [["gv-bench-park-white", 1.35, 0.7], ["gv-flowers-roses-pink", 1.3, 1.8]],
  ],
};

const WALLS: WallThings = { pictures: ["gv-hanging-ivy-mustard", "gv-hanging-pearls-coral"], north: ["gv-planter-long-mixed-white", "gv-bookshelf-low-white", "gv-planter-long-lavender-white", "gv-plant-shelf-white"],
  south: ["gv-planter-long-lavender-white", "gv-planter-long-mixed-white", "gv-planter-long-snake-white"], spare: [["gv-monstera-clay", 0.9, 1.4], ["gv-fern-clay", 2.2, 1.5]] };
const YARD: YardThings = { ground: ["gravel", "#cdbf9f"], west: [["gv-bush-hydrangea-pink", 0.7, 0.75], ["gv-bird-bath", 0.7, 2.2]], east: [["gv-bush-hydrangea-pink", 0.7, 0.75], ["gv-lotus-jar-green", 0.7, 2.2]],
  deck: [["gv-vegetable-bed-white", 1.2, 0.7], ["gv-bench-park-white", 3.6, 0.5]] };

/** Glass walls, white wood and a flowering tree in the middle of the team. */
export const GREENHOUSE_HOUSE: HouseDesign = {
  id: "greenhouse", name: { en: "Greenhouse studio", th: "สตูดิโอเรือนกระจก" },
  looks: [
    { form: "middle", colour: "#4c9a63", carpet: "#4f8a55", shell: { floor: ["slabs", "#d5ccb2"], wall: ["glass", "#e4ece0"], outside: ["glass", "#e4ece0"] } },
    { form: "islands", colour: "#b0653a", carpet: "#a8552f", shell: { floor: ["slabs", "#dcb893"], wall: ["glass", "#f0d9b8"], outside: ["glass", "#f0d9b8"] } },
  ],
  place: places(NORTH, SOUTH, TREATS),
  middle: (pen, middle) => alongWalls(pen, middle, WALLS),
  corner(pen, corner, { people, style: { carpet } }) {
    const { deep } = corner, x = pen.width / 2, z = deep ? 4.25 : 3.3;
    pen.rug(["soil"], 1.3, 1.25, 2.4, 2.1, { shape: "round" });
    pen.put("gv-tree-cherry-pink", 1.3, 1.1);
    pen.hang("gv-board-white-silver", 3.9); dress(pen, pen.against("north", "gv-kitchen-counter-wide-white", 4.1), ["gv-coffee-machine-teal", "gv-small-tulips-clay"]);
    pen.rug(["plush", carpet], x, z, 4.6, 3.1);
    tableWithSeats(pen, "gv-table-meeting-6-dressed-white", x, z, ["gv-chair-visitor-moss", "gv-chair-visitor-cream"], teamSeats(people, corner));
    if (!deep) { southCorners(pen, corner, () => { cornerThings(pen, corner, [["gv-monstera-clay", 0.6, 5.1], ["gv-fern-clay", 4.6, 5.1]]); }); return; }
    cornerThings(pen, corner, [["gv-planter-long-mixed-white", 4.05, 6.9], ["gv-cocoon-chair-cream", 4.45, 8.25], ["gv-planter-long-lavender-white", 1.05, 6.9], ["gv-croton-clay", 0.6, 8.2]]);
  },
  front(pen, front) { frontGarden(pen, front, FRONT); },
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way) => gateway(pen, way, { gate: "gv-rose-arch-white", mat: "gv-doormat-plain-moss", light: "gv-path-light-teal" }),
};
