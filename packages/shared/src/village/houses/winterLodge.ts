import type { HouseDesign } from "../designTypes.js";
import { tableWithSeats } from "../scenes.js";
import { drawYard, frontGarden, gateway, type FrontGarden, type YardThings } from "./gardens.js";
import { cornerThings, places, southCorners, teamSeats } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { dress, type Portrait } from "./portrait.js";

const TREATS = ["gv-drink-coffee-coral", "gv-drink-mug-cream", "gv-food-cookies", "gv-food-cake-slice-chocolate", "gv-food-toast", "gv-drink-coffee-cream"];

const NORTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-1-walnut", at: 0.95, chair: "gv-chair-task-cream", wall: [["gv-window-snow-white", 0.95]], tall: [["gv-wood-stove-cream", 2.35]], near: [["gv-log-basket-walnut", 2.3, 1.4]] },
  { desk: "gv-desk-dressed-3-walnut", at: 2.05, chair: "gv-chair-visitor-coral", wall: [["gv-tapestry-woven-cream", 0.95], ["gv-lamp-wall-lantern-gold", 2.4]], tall: [["gv-side-table-walnut", 0.6, "gv-tea-set-coral"]], near: [["gv-knitting-basket-coral", 0.65, 1.3], ["gv-cat-sleeping-calico", 0.7, 2.1]] },
  { desk: "gv-desk-bureau-walnut", at: 0.9, chair: "gv-chair-boss-wine", wall: [["gv-lamp-wall-candles-black", 0.95], ["gv-clock-cuckoo-walnut", 2.4]], tall: [["gv-log-basket-walnut", 2.38]], near: [["gv-dog-sleeping-brown", 2.25, 1.6]] },
  { desk: "gv-desk-dressed-2-walnut", at: 2.05, chair: "gv-chair-task-coral", wall: [["gv-wreath-rose", 0.7], ["gv-picture-mountains-walnut", 2.1]], tall: [["gv-filing-cabinet-2-cream", 0.6, "gv-snow-globe-coral"]], near: [["gv-planter-square-topiary-white", 0.55, 1.5]] },
  { desk: "gv-desk-writing-walnut", at: 0.95, chair: "gv-chair-visitor-cream", wall: [["gv-photo-wall-walnut", 1.35]], tall: [["gv-side-table-walnut", 2.5, "gv-gramophone-coral"]], near: [["gv-rug-sheepskin-cream", 0.98, 2], ["gv-teddy-giant-honey", 2.35, 1.5]] },
];
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-4-walnut", at: 0.95, chair: "gv-chair-task-coral", low: [["gv-gift-pile-gold", 2.15]], near: [["gv-lamp-floor-cream", 2.35, 0.5]] },
  { desk: "gv-desk-dressed-1-walnut", at: 2.05, chair: "gv-chair-visitor-cream", low: [["gv-log-basket-walnut", 1.62], ["gv-side-table-walnut", 2.6, "gv-drink-teapot-coral"]], near: [["gv-dog-sleeping-golden", 0.62, 0.55]] },
  { desk: "gv-sewing-table-white", at: 1.05, chair: "gv-chair-visitor-coral", low: [["gv-bookshelf-low-walnut", 1.02, "gv-teddy-bear-honey", "gv-lamp-table-ceramic-coral"]], near: [["gv-dried-pampas-natural", 2.5, 0.5]] },
  { desk: "gv-desk-dressed-3-walnut", at: 2.05, chair: "gv-chair-task-hoodie-cream", low: [["gv-record-cabinet-walnut", 1.95]], near: [["gv-guitar-acoustic-walnut", 0.55, 0.5]] },
  { desk: "gv-desk-ledger-walnut", at: 0.95, chair: "gv-chair-boss-wine", low: [["gv-shelf-binders-low-walnut", 0.96, "gv-candle-set-coral", "gv-snow-globe-honey"]], near: [["gv-cat-bed-coral", 2.35, 0.6]] },
];

const FRONT: FrontGarden = {
  ground: ["sand", "#e6edf3"],
  landmark: { width: 3.1, draw(pen, x) { pen.put("gv-sleigh-red", x + 1.6, 1.3); } },
  beside: [["gv-snowman-red", 0.7, 1.1]],
  scenes: [
    [["gv-bench-park-walnut", 1.35, 0.7], ["gv-flowers-roses-red", 1.3, 1.8]],
    [["gv-gingerbread-house", 0.9, 1], ["gv-stone-lantern", 2.2, 1.2]],
    [["gv-gift-pile-mixed", 0.95, 1.1], ["gv-path-light-coral", 2.2, 1.4]],
    [["gv-snowman-teal", 0.7, 1.4], ["gv-snowman-mustard", 2.05, 1]],
    [["gv-campfire", 1.3, 0.8], ["gv-fallen-log", 1.3, 1.95]],
  ],
};

const WALLS: WallThings = { pictures: ["gv-picture-mountains-gold", "gv-tapestry-quilt-coral"], north: ["gv-log-basket-walnut", "gv-bookshelf-low-walnut", "gv-planter-long-mixed-walnut"],
  south: ["gv-log-basket-walnut", "gv-planter-long-mixed-walnut", "gv-side-table-stump-oak"], spare: [["gv-gift-pile-mixed", 1.0, 1.5], ["gv-pouf-knitted-coral", 2.3, 1.5]] };
const YARD: YardThings = { ground: ["sand", "#e6edf3"], west: [["gv-snowman-teal", 0.7, 0.9], ["gv-flowers-roses-red", 0.75, 2.4]], east: [["gv-snowman-mustard", 0.7, 0.9], ["gv-flowers-roses-red", 0.75, 2.4]],
  deck: [["gv-bench-park-walnut", 1.2, 0.5], ["gv-snowman-red", 3.0, 1.0]] };

/** Red boards, wool, a fire and snow in front of the door. */
export const WINTER_LODGE_HOUSE: HouseDesign = {
  id: "winter-lodge", name: { en: "Winter lodge", th: "กระท่อมฤดูหนาว" },
  looks: [
    { form: "row", colour: "#b03a34", carpet: "#b5423c", shell: { floor: ["planks", "#9c6440"], wall: ["wood", "#a34433"], outside: ["siding", "#b13d35"] } },
    { form: "middle", colour: "#2f5f8f", carpet: "#2c5a8c", shell: { floor: ["planks", "#8f6c50"], wall: ["wood", "#2f5f8f"], outside: ["siding", "#356a9c"] } },
  ],
  place: places(NORTH, SOUTH, TREATS),
  middle: (pen, middle) => alongWalls(pen, middle, WALLS),
  corner(pen, corner, { people, style: { carpet } }) {
    const { deep } = corner, x = pen.width / 2, z = deep ? 4.25 : 3.4;
    pen.against("north", "gv-stockings-fireplace-red", 1.4); pen.put("gv-christmas-tree-red", 4.2, 1);
    pen.put("gv-rug-bear-brown", 1.4, 1.75);
    pen.rug(["plush", carpet], x, z, 4.6, 3.1);
    const table = tableWithSeats(pen, "gv-table-meeting-6-walnut", x, z, ["gv-chair-visitor-cream", "gv-chair-visitor-coral"], teamSeats(people, corner));
    dress(pen, table, ["gv-food-cookies", "gv-candle-set-coral", "gv-tea-set-coral"]);
    if (!deep) { southCorners(pen, corner, () => { dress(pen, pen.put("gv-cafe-counter-short-walnut", 4.65, 5.25), ["gv-coffee-machine-cream"]); cornerThings(pen, corner, [["gv-planter-square-topiary-white", 0.5, 5.25]]); }); return; }
    dress(pen, pen.put("gv-cafe-counter-walnut", 4.12, 6.98), ["gv-coffee-machine-cream", "gv-food-cupcakes"]);
    cornerThings(pen, corner, [["gv-flip-chart-coral", 0.75, 6.8], ["gv-coat-rack-walnut", 0.8, 8.25], ["gv-rocking-chair-walnut", 4.6, 8.15]]);
  },
  front: (pen, front) => frontGarden(pen, front, FRONT),
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way) => gateway(pen, way, { gate: "gv-arch-stone-red", mat: "gv-doormat-plain-coral", light: "gv-path-light-coral" }),
};
