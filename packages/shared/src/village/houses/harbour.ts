import type { HouseDesign } from "../designTypes.js";
import { tableWithSeats } from "../scenes.js";
import { drawYard, frontGarden, gateway, type FrontGarden, type YardThings } from "./gardens.js";
import { cornerThings, places, southCorners, teamSeats } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { dress, type Portrait } from "./portrait.js";

const TREATS = ["gv-drink-coffee-navy", "gv-food-donuts", "gv-drink-coffee-to-go-coral", "gv-food-snack-bowl", "gv-food-sandwich", "gv-drink-iced-latte"];

const NORTH: readonly Portrait[] = [
  // The navigator plans the next journey.
  { desk: "gv-desk-dressed-2-honey", at: 1, chair: "gv-chair-boss-ocean", wall: [["gv-picture-world-map-walnut", 1.25]], tall: [["gv-filing-cabinet-2-navy", 2.45, "gv-globe"]], near: [["gv-telescope-navy", 2.35, 1.75]] },
  // The surfer is here until the wind is right.
  { desk: "gv-desk-dressed-1-white", at: 2.05, chair: "gv-chair-task-coral", wall: [["gv-surfboard-stripes-coral", 0.42], ["gv-surfboard-flowers-teal", 1.2], ["gv-window-round-white", 2.28]], tall: [["gv-side-table-honey", 0.45, "gv-drink-coconut"]], near: [["gv-snake-plant-white", 2.68, 1.4], ["gv-cat-bed-navy", 0.62, 1.7]] },
  // The friend of the fish, and a cat that watches them.
  { desk: "gv-desk-dressed-4-honey", at: 0.95, chair: "gv-chair-task-navy", wall: [["gv-picture-whale-white", 0.8], ["gv-picture-koi-honey", 2.26]], tall: [["gv-side-table-honey", 2.35, "gv-fish-bowl-goldfish"]], near: [["gv-cat-sitting-ginger", 2.35, 1.35, 2]] },
  // The shipbuilder keeps the finished ones in bottles.
  { desk: "gv-desk-drawing-honey", at: 2.05, chair: "gv-stool-drafting-navy", wall: [["gv-clock-round-navy", 0.6], ["gv-picture-blueprint-white", 2.05]], tall: [["gv-filing-cabinet-2-coral", 0.6, "gv-ship-in-bottle-coral"]], near: [["gv-lamp-floor-coral", 0.5, 1.4], ["gv-paper-basket-navy", 2.5, 2.3]] },
  // The old captain with the parrot.
  { desk: "gv-desk-bureau-walnut", at: 0.95, chair: "gv-chair-boss-cognac", wall: [["gv-lamp-wall-globes-gold", 0.95], ["gv-picture-sea-walnut", 2.25]], tall: [["gv-side-table-walnut", 2.4, "gv-ship-in-bottle-navy"]], near: [["gv-rug-braided-navy", 0.98, 1.9], ["gv-parrot-scarlet", 2.4, 1.6]] },
];
const SOUTH: readonly Portrait[] = [
  // Just back from a long trip.
  { desk: "gv-desk-dressed-1-honey", at: 0.95, chair: "gv-chair-task-navy", low: [["gv-suitcases-navy", 1.05]], near: [["gv-lamp-floor-cream", 2.3, 0.5]] },
  { desk: "gv-desk-dressed-3-white", at: 2.05, chair: "gv-chair-mesh-navy", low: [["gv-planter-long-mixed-white", 1.98]], near: [["gv-dog-sleeping-golden", 0.64, 0.55], ["gv-pet-bowls-navy", 0.66, 1.3]] },
  { desk: "gv-desk-artist-honey", at: 0.95, chair: "gv-chair-task-coral", low: [["gv-shelf-binders-low-white", 0.96, "gv-camera-coral"]], near: [["gv-easel-sunset", 2.35, 0.65]] },
  { desk: "gv-desk-dressed-2-honey", at: 2.05, chair: "gv-chair-task-hoodie-navy", low: [["gv-record-cabinet-honey", 1.95]], near: [["gv-guitar-acoustic-honey", 0.5, 0.5]] },
  { desk: "gv-desk-dressed-4-white", at: 0.95, chair: "gv-chair-task-navy", low: [["gv-bookshelf-low-white", 1.02, "gv-ship-in-bottle-mustard", "gv-book-stack-cool"]], near: [["gv-rubber-plant-navy", 2.4, 0.6]] },
];

const FRONT: FrontGarden = {
  ground: ["sand", "#dfc07c"],
  // A yellow duck in the harbour basin, with a jetty.
  landmark: { width: 3.6, draw(pen, x) { pen.rug(["water"], x + 1.9, 1.15, 3.2, 2.1, { shape: "round" }); pen.rug(["deck"], x + 0.7, 1.15, 1.3, 0.7); pen.put("gv-rubber-duck-giant-yellow", x + 2.3, 1.1); } },
  beside: [["gv-lantern-post", 0.7, 0.8], ["gv-bush-hydrangea-blue", 0.75, 1.7]],
  scenes: [
    [["gv-deck-chair-coral", 0.85, 1.2, 1], ["gv-side-table-honey", 2.0, 0.9]],
    [["gv-bush-hydrangea-blue", 0.8, 0.8], ["gv-rocks-small", 1.9, 1.6], ["gv-tall-grass-gold", 2, 0.7]],
    [["gv-picnic-blanket-navy", 1.35, 1.2]],
    [["gv-message-bottle-sea", 1.05, 1.1], ["gv-tall-grass-gold", 2.1, 0.8]],
    [["gv-bicycle-navy", 1.35, 0.7], ["gv-flowers-daisies-white", 1.3, 1.8]],
  ],
};

const WALLS: WallThings = { pictures: ["gv-picture-whale-white"], north: ["gv-coffee-table-trunk-blue", "gv-planter-long-snake-white", "gv-aquarium-large-honey"],
  south: ["gv-planter-long-mixed-white", "gv-coffee-table-trunk-blue", "gv-planter-long-snake-white"], spare: [["gv-treasure-chest-walnut", 1.0, 1.6], ["gv-areca-palm-white", 2.3, 1.4]] };
const YARD: YardThings = { ground: ["sand", "#dfc07c"], west: [["gv-deck-chair-coral", 0.75, 0.8, 1], ["gv-tall-grass-gold", 0.7, 2.3]], east: [["gv-deck-chair-navy", 0.75, 0.8, 3], ["gv-bush-hydrangea-blue", 0.75, 2.3]],
  deck: [["gv-deck-chair-coral", 0.9, 1.1], ["gv-side-table-honey", 1.9, 1.0], ["gv-deck-chair-navy", 2.9, 1.1], ["gv-areca-palm-white", 4.2, 0.9]] };

/** Sea-blue walls with surfboards, an aquarium, and a yellow duck in the harbour in front of the door. */
export const HARBOUR_HOUSE: HouseDesign = {
  id: "harbour", name: { en: "Harbour house", th: "บ้านท่าเรือ" },
  looks: [
    { form: "middle", colour: "#2f6da8", carpet: "#2b6296", shell: { floor: ["planks", "#c0a078"], wall: ["wainscot", "#2f70a8"], outside: ["siding", "#4385bd"] } },
    { form: "step", colour: "#cf5f47", carpet: "#a83f33", shell: { floor: ["planks", "#d8bd92"], wall: ["wainscot", "#cc5a43"], outside: ["siding", "#d96f55"] } },
  ],
  place: places(NORTH, SOUTH, TREATS),
  middle: (pen, middle) => alongWalls(pen, middle, WALLS),
  corner(pen, corner, { people, style: { carpet } }) {
    const { deep } = corner, x = pen.width / 2, z = deep ? 3.8 : 2.95;
    pen.rug(["plush", "#efe6d2"], x, z, 4.6, 3.6, { shape: "round" });
    pen.rug(["plush", carpet], x, z, 4.2, 3.2, { shape: "round" });
    pen.hang("gv-surfboard-stripes-coral", 0.42); pen.hang("gv-surfboard-flowers-teal", 4.76);
    pen.hang("gv-window-round-white", 1.35); pen.hang("gv-window-round-white", 2.7);
    pen.against("north", "gv-aquarium-large-honey", 2); pen.against("north", "gv-flip-chart-navy", 3.75);
    tableWithSeats(pen, "gv-table-meeting-6-dressed-honey", x, z, ["gv-chair-visitor-navy", "gv-chair-visitor-coral"], teamSeats(people, corner));
    if (!deep) { southCorners(pen, corner, () => { dress(pen, pen.put("gv-cafe-counter-short-navy", 4.65, 5.25), ["gv-coffee-machine-coral"]); cornerThings(pen, corner, [["gv-lamp-floor-coral", 0.5, 4.95]]); }); return; }
    dress(pen, pen.put("gv-cafe-counter-navy", 4.15, 6.6), ["gv-coffee-machine-coral", "gv-food-croissants"]);
    cornerThings(pen, corner, [["gv-sofa-loveseat-navy", 4.34, 8.1], ["gv-treasure-chest-walnut", 0.95, 7.0], ["gv-umbrella-stand-navy", 0.6, 8.15]]);
  },
  front: (pen, front) => frontGarden(pen, front, FRONT),
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way) => gateway(pen, way, { gate: "gv-arch-stone-sky", mat: "gv-doormat-plain-navy", light: "gv-path-light-coral" }),
};
