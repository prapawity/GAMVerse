import type { HouseDesign } from "../designTypes.js";
import { lay, tableWithSeats } from "../scenes.js";
import { aisleScene, people, tableSeats, type AisleScene } from "./aisleScenes.js";
import { drawYard, frontGarden, gateway, type FrontGarden, type YardThings } from "./gardens.js";
import { cornerThings, southCorners } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { dress, type Portrait } from "./portrait.js";

const TREATS = ["gv-food-croissants", "gv-drink-coffee-mustard", "gv-food-cookies", "gv-drink-mug-cream"];

const NORTH: readonly Portrait[] = [
  // Answers the phone first in the morning.
  { desk: "gv-desk-dressed-4-white", at: 0.95, chair: "gv-chair-task-mustard", wall: [["gv-board-cork-honey", 1.2]], tall: [["gv-filing-cabinet-2-mustard", 2.42, "gv-small-daisies-clay"]] },
  // Draws the boxes and the labels.
  { desk: "gv-desk-artist-birch", at: 2.05, chair: "gv-chair-task-cream", wall: [["gv-picture-fruit-white", 2.05], ["gv-calendar-mustard", 0.6]], tall: [["gv-side-table-honey", 0.6, "gv-vase-sunflowers-cream"]] },
  // Plans who drives where.
  { desk: "gv-desk-dressed-2-white", at: 0.95, chair: "gv-chair-task-cream", wall: [["gv-picture-world-map-honey", 1.3]], near: [["gv-monstera-clay", 2.35, 0.75]] },
  // Tries new kinds of grain on the window sill.
  { desk: "gv-desk-plants-birch", at: 2.05, chair: "gv-chair-visitor-mustard", wall: [["gv-window-flowers-white", 1.9]], tall: [["gv-shelf-ladder-honey", 0.62]] },
  // Writes the recipe book of the company.
  { desk: "gv-desk-bureau-birch", at: 0.95, chair: "gv-chair-boss-ivory", tall: [["gv-bookshelf-narrow-1-honey", 2.4]] },
  // Checks each invoice twice.
  { desk: "gv-desk-ledger-white", at: 2.05, chair: "gv-chair-task-mustard", wall: [["gv-clock-round-cream", 2.05]], tall: [["gv-filing-cabinet-4-cream", 0.6]] },
  // Programs the shop on the internet.
  { desk: "gv-desk-coder-birch", at: 0.95, chair: "gv-chair-mesh-teal", wall: [["gv-poster-coffee-mustard", 2.4]], near: [["gv-fern-clay", 2.35, 0.8]] },
  // Asks customers what they like.
  { desk: "gv-desk-dressed-3-white", at: 2.05, chair: "gv-chair-task-cream", wall: [["gv-photo-wall-honey", 1.45]], tall: [["gv-pothos-stand-clay", 0.5]] },
];
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-1-white", at: 0.95, chair: "gv-chair-task-mustard", low: [["gv-shelf-binders-low-birch", 0.98, "gv-piggy-bank-mustard", "gv-small-daisies-clay"]], near: [["gv-lamp-floor-mustard", 2.35, 0.5]] },
  { desk: "gv-desk-dressed-4-birch", at: 2.05, chair: "gv-chair-task-hoodie-cream", low: [["gv-planter-long-mixed-honey", 1.98]], near: [["gv-umbrella-stand-mustard", 0.6, 0.6]] },
  { desk: "gv-desk-ledger-birch", at: 0.95, chair: "gv-chair-task-cream", low: [["gv-archive-boxes-white", 1.0]], near: [["gv-croton-clay", 2.4, 0.75]] },
  { desk: "gv-desk-dressed-2-white", at: 2.05, chair: "gv-chair-mesh-teal", low: [["gv-bookshelf-low-birch", 1.95, "gv-lamp-table-ceramic-mustard"]], near: [["gv-dog-sleeping-shiba", 0.64, 0.75]] },
  { desk: "gv-desk-dressed-3-birch", at: 0.95, chair: "gv-chair-task-mustard", low: [["gv-planter-long-lavender-honey", 1.02]], near: [["gv-monstera-clay", 2.35, 0.75]] },
  { desk: "gv-desk-artist-white", at: 2.05, chair: "gv-chair-task-cream", low: [["gv-shelf-binders-low-honey", 1.98, "gv-camera-walnut"]], near: [["gv-rubber-plant-clay", 0.6, 0.7]] },
  { desk: "gv-desk-coder-white", at: 0.95, chair: "gv-chair-task-mustard", low: [["gv-bookshelf-low-honey", 1.0, "gv-book-stack-warm", "gv-radio-mustard"]], near: [["gv-snake-plant-clay", 2.35, 0.6]] },
  { desk: "gv-desk-plants-white", at: 2.05, chair: "gv-chair-visitor-cream", low: [["gv-planter-long-snake-honey", 1.98]], near: [["gv-lamp-floor-cream", 0.6, 0.5]] },
];

/** A field of wheat behind a rail, big enough to be seen from the next lane. */
const FRONT: FrontGarden = {
  ground: ["paving", "#c99a6e"],
  landmark: { width: 3.7, draw(pen, x) { for (const [dx, z] of [[0.95, 0.85], [2.7, 0.85], [1.85, 1.35], [0.95, 1.8], [2.7, 1.8]] as const) pen.put("gv-tall-grass-gold", x + dx, z); } },
  beside: [["gv-bush-flowers-yellow", 0.75, 0.75], ["gv-flowers-marigolds-orange", 0.75, 1.8]],
  scenes: [
    [["gv-bench-park-honey", 1.35, 0.75], ["gv-flowers-marigolds-yellow", 1.35, 1.8]],
    [["gv-crop-bed-carrots", 1.35, 1.05]],
    [["gv-bicycle-mustard", 1.35, 0.75], ["gv-flowers-daisies-yellow", 1.3, 1.85]],
    [["gv-beehive", 1.0, 0.85], ["gv-flowers-lavender", 1.4, 1.85]],
  ],
};
const WALLS: WallThings = { pictures: ["gv-board-cork-honey", "gv-wall-shelf-plants-honey", "gv-picture-fruit-white"], north: ["gv-shelf-binders-low-birch", "gv-planter-long-mixed-honey", "gv-bookshelf-low-birch"],
  south: ["gv-planter-long-mixed-honey", "gv-shelf-binders-low-birch", "gv-planter-long-lavender-honey"], spare: [["gv-sofa-loveseat-mustard", 1.5, 2.1, 2], ["gv-coffee-table-birch", 1.5, 0.9]] };
const MIDDLE: AisleScene = { runner: "gv-runner-wheat-green", picture: "gv-rug-round-mustard", group: [["gv-pouf-knitted-mustard", -1.28, 0.75], ["gv-coffee-table-birch", 0, 0.75], ["gv-pouf-knitted-cream", 1.28, 0.75]] };
const YARD: YardThings = { ground: ["paving", "#c99a6e"], west: [["gv-bench-park-honey", 0.5, 1.0, 1], ["gv-flowers-marigolds-orange", 0.7, 2.7]], east: [["gv-herb-box-honey", 0.75, 0.7], ["gv-herb-box-honey", 0.75, 1.5], ["gv-bush-flowers-yellow", 0.75, 2.6]],
  deck: [["gv-bench-park-honey", 1.2, 0.6], ["gv-planter-long-lavender-honey", 3.6, 0.5]] };

/** An office in an old bakery: a round brick oven warms the team's table. The second look is a mill. */
export const BAKERY_HOUSE: HouseDesign = {
  id: "bakery", name: { en: "Old bakery house", th: "บ้านโรงอบเก่า" },
  looks: [
    { form: "court", colour: "#d9772b", carpet: "#2f6b58", shell: { floor: ["tiles", "#82402b"], wall: ["wainscot", "#e0a040"], outside: ["siding", "#e2953a"] } },
    { form: "row", colour: "#3f8c78", carpet: "#b5522f", shell: { floor: ["tiles", "#2b5745"], wall: ["wainscot", "#5fa88c"], outside: ["siding", "#47937c"] } },
  ],
  place: people(NORTH, SOUTH, TREATS),
  middle(pen, middle, { look }) { aisleScene(pen, middle, look ? { ...MIDDLE, runner: "gv-runner-wheat-red" } : MIDDLE); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, { people: count, look, style: { carpet } }) {
    const { deep } = corner, x = pen.width / 2, z = deep ? 3.8 : 3.35;
    if (look) pen.put("gv-windmill-green", 1.45, 0.75); else pen.against("north", "gv-bread-oven", 1.45);
    pen.hang("gv-wall-tv-chart", 3.98); pen.against("north", "gv-shelf-binders-low-birch", 3.98);
    pen.rug(["plush", carpet], x, z, 4.4, 3.3);
    lay(pen, tableWithSeats(pen, "gv-table-meeting-6-birch", x, z, ["gv-chair-visitor-mustard", "gv-chair-visitor-cream"], tableSeats(count, deep)), [["gv-table-charts", -0.1, 0.1], ["gv-food-bread-basket", -1.05, -0.2], ["gv-laptop-open-silver", 1.05, 0.2], ["gv-drink-teapot-mustard", 0.95, -0.4]]);
    if (!deep) { southCorners(pen, corner, () => { dress(pen, pen.put("gv-kitchen-counter-honey", 4.65, 5.28), ["gv-coffee-machine-cream"]); }); return; }
    dress(pen, pen.put("gv-kitchen-counter-wide-honey", 4.1, 6.5), ["gv-coffee-machine-cream", "gv-food-fruit-bowl"]);
    cornerThings(pen, corner, [["gv-armchair-mustard", 4.55, 7.9, 3], ["gv-kanban-wheels", 1.15, 6.6], ["gv-monstera-clay", 0.7, 7.75]]);
  },
  front: (pen, front) => frontGarden(pen, front, FRONT),
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way, { look }) => gateway(pen, way, { gate: look ? "gv-gate-wheat-green" : "gv-gate-wheat-brick", mat: "gv-doormat-plain-walnut", light: "gv-path-light-mustard" }),
};
