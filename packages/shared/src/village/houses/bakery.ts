import type { HouseDesign } from "../designTypes.js";
import { tableWithSeats } from "../scenes.js";
import { drawYard, frontGarden, gateway, type FrontGarden, type YardThings } from "./gardens.js";
import { cornerThings, places, southCorners, teamSeats } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { dress, type Portrait } from "./portrait.js";

const TREATS = ["gv-food-croissants", "gv-food-donuts", "gv-drink-coffee-mustard", "gv-food-cake-slice-strawberry", "gv-food-cookies", "gv-food-macarons"];

const NORTH: readonly Portrait[] = [
  // The baker is up first, with a trolley of warm trays.
  { desk: "gv-desk-dressed-1-honey", at: 0.95, chair: "gv-chair-task-mustard", wall: [["gv-kitchen-mug-shelf-honey", 0.92], ["gv-clock-round-coral", 2.4]], tall: [["gv-tray-trolley-cream", 2.4]], near: [["gv-bottle-crate-tomato", 2.45, 1.3]] },
  // Cakes are designed before they are baked.
  { desk: "gv-desk-artist-honey", at: 2.1, chair: "gv-chair-task-coral", wall: [["gv-kitchen-spice-shelf-honey", 0.68], ["gv-picture-fruit-honey", 2.08]], tall: [["gv-kitchen-drawers-cream", 0.6, "gv-stand-mixer-coral"]], near: [["gv-pedal-bin-mustard", 0.55, 1.5]] },
  // Grandmother's quilt, wool, and the cat that sleeps on it.
  { desk: "gv-desk-dressed-3-honey", at: 0.95, chair: "gv-chair-visitor-mustard", wall: [["gv-tapestry-quilt-mustard", 0.95], ["gv-lamp-wall-shade-coral", 2.42]], tall: [["gv-side-table-basket-honey", 2.42, "gv-lamp-table-ceramic-coral"]], near: [["gv-knitting-basket-coral", 2.42, 1.2], ["gv-cat-sleeping-ginger", 2.3, 2.1]] },
  // Herbs from the window sill.
  { desk: "gv-desk-plants-honey", at: 2.1, chair: "gv-chair-task-cream", wall: [["gv-hanging-flowers-coral", 0.6], ["gv-window-flowers-honey", 2.05]], tall: [["gv-kitchen-shelves-cream", 0.58, "gv-small-basil-clay"]], near: [["gv-fern-mustard", 0.62, 1.55]] },
  // The recipe book is written here.
  { desk: "gv-desk-bureau-honey", at: 0.95, chair: "gv-chair-cantilever-cognac", wall: [["gv-lamp-wall-globes-copper", 0.95]], tall: [["gv-bookshelf-narrow-1-honey", 2.42]], near: [["gv-cat-bed-mustard", 2.35, 1.5]] },
];
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-ledger-honey", at: 0.95, chair: "gv-chair-task-mustard", low: [["gv-shelf-binders-low-honey", 0.96, "gv-piggy-bank-mustard", "gv-small-daisies-clay"]], near: [["gv-lamp-floor-mustard", 2.35, 0.5]] },
  // Brings the bread by bicycle.
  { desk: "gv-desk-dressed-4-honey", at: 2.05, chair: "gv-chair-task-hoodie-coral", low: [["gv-bicycle-mustard", 1.95]], near: [["gv-umbrella-stand-mustard", 0.6, 0.5]] },
  // Aprons are sewn here.
  { desk: "gv-sewing-table-honey", at: 1.05, chair: "gv-chair-visitor-coral", low: [["gv-chest-of-drawers-honey", 0.83, "gv-lamp-table-ceramic-mustard", "gv-photo-frame-cat-honey"]], near: [["gv-croton-clay", 2.5, 0.6]] },
  { desk: "gv-desk-dressed-2-honey", at: 2.05, chair: "gv-chair-mesh-coral", low: [["gv-kitchen-counter-wide-cream", 1.98, "gv-coffee-capsules-coral", "gv-drink-teapot-mustard"]], near: [["gv-dog-sleeping-shiba", 0.62, 0.55], ["gv-pet-bowls-coral", 0.66, 1.3]] },
  { desk: "gv-desk-dressed-3-honey", at: 0.95, chair: "gv-chair-task-cream", low: [["gv-planter-long-mixed-honey", 1.02]], near: [["gv-monstera-clay", 2.35, 0.65]] },
];

const FRONT: FrontGarden = {
  ground: ["cobbles", "#c79a6c"],
  // Fresh orange juice for everybody who passes.
  landmark: { width: 2.7, draw(pen, x) { pen.put("gv-juice-stand-mustard", x + 1.3, 1.35); } },
  beside: [["gv-cafe-menu-easel-honey", 0.65, 0.6], ["gv-bush-round-spring", 0.72, 1.7]],
  scenes: [
    [["gv-picnic-table-honey", 1.35, 1.1], ["gv-picnic-bench-honey", 1.35, 2.05]],
    [["gv-vegetable-bed-honey", 1.35, 0.8], ["gv-watering-can-mustard", 0.9, 1.9], ["gv-flowers-marigolds-orange", 2, 1.8]],
    [["gv-barbecue-coral", 1, 0.9], ["gv-flowers-daisies-white", 1.5, 1.9]],
    [["gv-pumpkin-patch", 0.95, 1.2], ["gv-garden-gnome-mustard", 2.2, 1.1]],
    [["gv-bicycle-coral", 1.35, 0.7], ["gv-flowers-roses-yellow", 1.3, 1.8]],
  ],
};

const WALLS: WallThings = { pictures: ["gv-kitchen-mug-shelf-honey", "gv-picture-fruit-honey"], north: ["gv-kitchen-counter-wide-cream", "gv-planter-long-mixed-honey", "gv-bottle-crate-mustard"],
  south: ["gv-planter-long-mixed-honey", "gv-bottle-crate-mustard", "gv-planter-long-lavender-honey"], spare: [["gv-tray-trolley-cream", 0.9, 1.6], ["gv-croton-clay", 2.2, 1.5]] };
const YARD: YardThings = { ground: ["cobbles", "#c79a6c"], west: [["gv-cafe-table-cloth-coral", 0.7, 2.0], ["gv-bush-round-spring", 0.7, 0.75]], east: [["gv-cafe-table-cloth-mustard", 0.7, 2.0], ["gv-bush-round-spring", 0.7, 0.75]],
  deck: [["gv-cafe-table-cloth-coral", 0.9, 1.1], ["gv-cafe-table-cloth-mustard", 2.6, 1.1]] };

/** Orange stripes, a family kitchen along the wall and one long table for everybody. */
export const BAKERY_HOUSE: HouseDesign = {
  id: "bakery", name: { en: "Bakery house", th: "บ้านเบเกอรี่" },
  looks: [
    { form: "court", colour: "#d9772b", carpet: "#c4552f", shell: { floor: ["checker", "#ecc99a"], wall: ["stripes", "#e08a34"], outside: ["siding", "#df8238"] } },
    { form: "row", colour: "#3f8c78", carpet: "#2f6d62", shell: { floor: ["checker", "#dccfa0"], wall: ["stripes", "#4f9d86"], outside: ["siding", "#47937c"] } },
  ],
  place: places(NORTH, SOUTH, TREATS),
  middle: (pen, middle) => alongWalls(pen, middle, WALLS),
  corner(pen, corner, { people, style: { carpet } }) {
    const { deep } = corner, x = pen.width / 2, z = deep ? 3.8 : 3;
    // The shop front with the cakes of the day, and the family's cooker beside it.
    pen.hang("gv-window-shop-coral", 1.7); pen.against("north", "gv-cafe-pastry-case-honey", 1.7);
    pen.against("north", "gv-water-cooler-coral", 0.36); pen.against("north", "gv-pedal-bin-mustard", 3.06);
    pen.against("north", "gv-kitchen-range-cream", 4.24); pen.hang("gv-kitchen-hood-cream", 4.24);
    pen.rug(["plush", carpet], x, z, 4.6, 3.1);
    const table = tableWithSeats(pen, "gv-cafe-table-long-honey", x, z, ["gv-cafe-chair-ladder-coral", "gv-cafe-chair-ladder-mustard", "gv-cafe-chair-ladder-teal"], teamSeats(people, corner));
    dress(pen, table, ["gv-food-bread-basket", "gv-food-fruit-bowl", "gv-tea-set-coral"]);
    if (!deep) { southCorners(pen, corner, () => { dress(pen, pen.put("gv-cafe-counter-short-honey", 4.65, 5.25), ["gv-coffee-machine-coral"]); cornerThings(pen, corner, [["gv-cafe-menu-easel-honey", 0.5, 5.2]]); }); return; }
    dress(pen, pen.put("gv-kitchen-counter-wide-cream", 4.12, 6.7), ["gv-coffee-machine-coral", "gv-food-birthday-cake-strawberry"]);
    cornerThings(pen, corner, [["gv-whiteboard-easel-honey", 0.7, 6.8], ["gv-coat-rack-honey", 0.8, 8.25], ["gv-armchair-mustard", 4.45, 8.1]]);
  },
  front: (pen, front) => frontGarden(pen, front, FRONT),
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way) => gateway(pen, way, { gate: "gv-bunting-poles-mixed", mat: "gv-doormat-plain-coral", light: "gv-path-light-coral" }),
};
