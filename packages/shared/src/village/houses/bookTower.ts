import type { HouseDesign } from "../designTypes.js";
import { tableWithSeats } from "../scenes.js";
import { drawYard, frontGarden, gateway, type FrontGarden, type YardThings } from "./gardens.js";
import { cornerThings, places, southCorners, teamSeats } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { dress, type Portrait } from "./portrait.js";

const TREATS = ["gv-drink-coffee-cream", "gv-book-open-teal", "gv-drink-mug-mustard", "gv-food-cookies", "gv-book-open-plum", "gv-drink-teapot-teal"];

const NORTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-3-walnut", at: 0.95, chair: "gv-chair-boss-cognac", wall: [["gv-picture-mountains-gold", 0.95]], tall: [["gv-bookshelf-narrow-1-walnut", 2.42]], near: [["gv-magazine-rack-walnut", 2.3, 1.45]] },
  { desk: "gv-desk-writing-walnut", at: 2.05, chair: "gv-chair-visitor-moss", wall: [["gv-poster-mushrooms-mustard", 0.6], ["gv-picture-leaf-gold", 1.6], ["gv-lamp-wall-shade-mustard", 2.55]], tall: [["gv-filing-cabinet-2-moss", 0.6, "gv-globe"]], near: [["gv-fern-clay", 0.62, 1.5]] },
  { desk: "gv-desk-bureau-walnut", at: 0.95, chair: "gv-chair-boss-bottle", wall: [["gv-lamp-wall-candles-gold", 0.95]], tall: [["gv-gramophone-cabinet-walnut", 2.38]], near: [["gv-cat-sleeping-grey", 2.35, 1.6]] },
  { desk: "gv-desk-ledger-walnut", at: 2.05, chair: "gv-chair-task-moss", wall: [["gv-wall-shelf-books-walnut", 2.05]], tall: [["gv-floor-clock-walnut", 0.55]], near: [["gv-peace-lily-clay", 0.6, 1.3]] },
  { desk: "gv-desk-dressed-1-walnut", at: 0.95, chair: "gv-chair-task-mustard", wall: [["gv-picture-cat-gold", 0.5], ["gv-picture-moon-gold", 1.6]], tall: [["gv-shelf-ladder-walnut", 2.38]], near: [["gv-cat-bed-moss", 2.35, 1.7]] },
];
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-2-walnut", at: 0.95, chair: "gv-chair-task-moss", low: [["gv-bookshelf-low-walnut", 1.02, "gv-globe", "gv-book-stack-mixed"]], near: [["gv-lamp-floor-moss", 2.35, 0.5]] },
  { desk: "gv-desk-writing-walnut", at: 2.05, chair: "gv-chair-cantilever-cognac", low: [["gv-chest-of-drawers-walnut", 2.17, "gv-lamp-table-stained-glass-teal", "gv-hourglass-mustard"]], near: [["gv-weeping-fig-clay", 0.62, 0.65]] },
  { desk: "gv-desk-ledger-walnut", at: 0.95, chair: "gv-chair-visitor-mustard", low: [["gv-suitcases-teal", 1.05]], near: [["gv-dog-sleeping-brown", 2.35, 0.55]] },
  { desk: "gv-desk-dressed-3-walnut", at: 2.05, chair: "gv-chair-task-hoodie-cream", low: [["gv-chess-table-walnut", 0.8]], near: [["gv-rubber-plant-clay", 0.6, 0.6]] },
  { desk: "gv-desk-dressed-4-walnut", at: 0.95, chair: "gv-chair-task-moss", low: [["gv-shelf-binders-low-walnut", 0.96, "gv-music-box-teal", "gv-book-stack-cool"]], near: [["gv-lamp-tripod-mustard", 2.35, 0.55]] },
];

const FRONT: FrontGarden = {
  ground: ["cobbles", "#8b8a70"],
  // The little library for the whole village, watched by two stone cats.
  landmark: { width: 2.9, draw(pen, x) { pen.put("gv-street-library-teal", x + 1, 1.2); pen.put("gv-statue-cat-stone", x + 2.42, 1.3); } },
  beside: [["gv-statue-cat-stone", 0.6, 1.3]],
  scenes: [
    [["gv-bench-park-walnut", 1.3, 0.8], ["gv-flowers-roses-red", 1.3, 1.85]],
    [["gv-hedge-low-straight-deep", 1.3, 0.5], ["gv-graduation-set-moss", 1.2, 1.5]],
    [["gv-bush-round-deep", 0.8, 0.8], ["gv-mushrooms", 2, 0.9], ["gv-flowers-daisies-yellow", 1.3, 1.9]],
    [["gv-topiary-cat-deep", 0.85, 1.1], ["gv-flowers-lavender", 1.6, 1.85]],
    [["gv-bush-hydrangea-violet", 0.8, 0.8], ["gv-garden-gnome-teal", 2, 1.1], ["gv-flowers-marigolds-yellow", 0.95, 1.85]],
  ],
};

const WALLS: WallThings = { north: ["gv-bookshelf-wide-1-walnut", "gv-bookshelf-wide-2-walnut", "gv-planter-long-snake-walnut"],
  south: ["gv-bookshelf-low-walnut", "gv-planter-long-mixed-walnut", "gv-bookshelf-low-walnut"], spare: [["gv-side-table-stump-oak", 0.8, 1.5], ["gv-rubber-plant-clay", 2.1, 1.4]] };
const YARD: YardThings = { ground: ["cobbles", "#8b8a70"], west: [["gv-bush-round-deep", 0.7, 0.62], ["gv-bench-park-walnut", 0.5, 2.22, 1]], east: [["gv-bush-round-deep", 0.7, 0.62], ["gv-topiary-cat-deep", 0.7, 2.2]],
  deck: [["gv-bench-park-walnut", 1.2, 0.5], ["gv-street-library-teal", 3.2, 0.9]] };

/** Moss-green leaves, dark wood and books up to the ceiling. */
export const BOOK_TOWER_HOUSE: HouseDesign = {
  id: "book-tower", name: { en: "Book tower house", th: "บ้านหอหนังสือ" },
  looks: [
    { form: "islands", colour: "#5f7f3f", carpet: "#8c3f33", shell: { floor: ["carpet", "#456f5c"], wall: ["leaves", "#86a052"], outside: ["siding", "#7a9450"] } },
    { form: "row", colour: "#8f3f3a", carpet: "#2f5a4c", shell: { floor: ["carpet", "#7a4a44"], wall: ["leaves", "#b06a52"], outside: ["siding", "#8f3f3a"] } },
  ],
  place: places(NORTH, SOUTH, TREATS),
  middle: (pen, middle) => alongWalls(pen, middle, WALLS),
  corner(pen, corner, { people, style: { carpet } }) {
    const { deep } = corner, x = pen.width / 2, z = deep ? 3.9 : 3;
    pen.against("north", "gv-shelf-library-walnut", 1.67); pen.against("north", "gv-bookshelf-narrow-1-walnut", 3.86); pen.against("north", "gv-lamp-floor-mustard", 4.8);
    pen.rug(["plush", carpet], x, z, 4.6, 3.2);
    const table = tableWithSeats(pen, "gv-table-meeting-6-walnut", x, z, ["gv-chair-visitor-mustard", "gv-chair-visitor-moss"], teamSeats(people, corner));
    dress(pen, table, ["gv-book-open-plum", "gv-lamp-table-stained-glass-teal", "gv-book-stack-warm"]);
    dress(pen, pen.put("gv-cafe-counter-short-walnut", 4.62, deep ? 6.6 : 5.25), ["gv-coffee-machine-cream"]);
    if (!deep) { southCorners(pen, corner, () => { cornerThings(pen, corner, [["gv-lamp-floor-moss", 0.5, 5.3]]); }); return; }
    // Somebody always reads here.
    cornerThings(pen, corner, [["gv-whiteboard-easel-walnut", 0.75, 6.6], ["gv-lamp-floor-mustard", 4.78, 7.35], ["gv-wing-chair-mustard", 4.35, 8.15], ["gv-bookshelf-narrow-1-walnut", 0.6, 8.3]]);
  },
  front: (pen, front) => frontGarden(pen, front, FRONT),
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way) => gateway(pen, way, { gate: "gv-arch-stone-sage", mat: "gv-doormat-plain-moss", light: "gv-path-light-mustard" }),
};
