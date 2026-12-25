import type { HouseDesign } from "../designTypes.js";
import { aisleScene, people, type AisleScene } from "./aisleScenes.js";
import { drawYard, frontGarden, gateway, type FrontGarden, type YardThings } from "./gardens.js";
import { alongWalls, type WallThings } from "./middles.js";
import type { Loose, Portrait } from "./portrait.js";
import { teamCorner } from "./teamCorner.js";

const TREATS = ["gv-drink-coffee-cream", "gv-drink-mug-mustard", "gv-book-open-teal", "gv-food-cookies"];

const NORTH: readonly Portrait[] = [
  // Reads every text before it is printed.
  { desk: "gv-desk-dressed-3-birch", at: 0.95, chair: "gv-chair-office-mustard", wall: [["gv-wall-shelf-books-birch", 1.0]], tall: [["gv-bookshelf-narrow-1-birch", 2.4]] },
  // Knows where every book stands.
  { desk: "gv-desk-ledger-birch", at: 2.05, chair: "gv-chair-office-cream", wall: [["gv-picture-leaf-gold", 2.05]], tall: [["gv-filing-cabinet-2-cream", 0.6, "gv-globe"]] },
  // Writes letters by hand.
  { desk: "gv-desk-bureau-birch", at: 0.95, chair: "gv-chair-boss-ivory", tall: [["gv-floor-clock-honey", 2.4]] },
  // Draws the covers.
  { desk: "gv-desk-artist-birch", at: 2.05, chair: "gv-chair-mesh-teal", wall: [["gv-poster-mushrooms-mustard", 0.65], ["gv-picture-moon-gold", 2.05]], near: [["gv-fern-clay", 0.65, 0.8]] },
  // Finds new authors.
  { desk: "gv-desk-dressed-4-birch", at: 0.95, chair: "gv-chair-office-mustard", wall: [["gv-board-cork-honey", 1.2]], tall: [["gv-shelf-ladder-honey", 2.38]] },
  // Programs the catalogue.
  { desk: "gv-desk-coder-birch", at: 2.05, chair: "gv-chair-office-cream", wall: [["gv-clock-round-cream", 2.05]], tall: [["gv-filing-cabinet-4-cream", 0.6]] },
  // Translates from five languages.
  { desk: "gv-desk-dressed-2-birch", at: 0.95, chair: "gv-chair-office-coral", wall: [["gv-picture-world-map-gold", 1.3]], near: [["gv-rubber-plant-clay", 2.4, 0.75]] },
  // Plans readings and guests.
  { desk: "gv-desk-dressed-1-birch", at: 2.05, chair: "gv-chair-visitor-mustard", wall: [["gv-calendar-mustard", 2.05]], tall: [["gv-bookshelf-narrow-1-honey", 0.6]] },
];
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-2-birch", at: 0.95, chair: "gv-chair-office-mustard", low: [["gv-bookshelf-low-birch", 1.02, "gv-globe", "gv-book-stack-mixed"]], near: [["gv-lamp-floor-mustard", 2.35, 0.5]] },
  { desk: "gv-desk-writing-birch", at: 2.05, chair: "gv-chair-office-cream", low: [["gv-bookshelf-low-honey", 1.95, "gv-lamp-table-ceramic-teal", "gv-book-stack-cool"]], near: [["gv-peace-lily-clay", 0.6, 0.65]] },
  { desk: "gv-desk-dressed-3-birch", at: 0.95, chair: "gv-chair-office-coral", low: [["gv-planter-long-snake-honey", 1.02]], near: [["gv-dog-sleeping-brown", 2.36, 0.75]] },
  { desk: "gv-desk-coder-birch", at: 2.05, chair: "gv-chair-task-hoodie-cream", low: [["gv-bookshelf-low-birch", 1.95, "gv-book-stack-warm", "gv-hourglass-mustard"]], near: [["gv-snake-plant-clay", 0.6, 0.6]] },
  { desk: "gv-desk-dressed-4-birch", at: 0.95, chair: "gv-chair-mesh-teal", low: [["gv-shelf-binders-low-birch", 0.98, "gv-book-stack-cool"]], near: [["gv-lamp-floor-cream", 2.35, 0.5]] },
  { desk: "gv-desk-ledger-birch", at: 2.05, chair: "gv-chair-office-mustard", low: [["gv-planter-long-mixed-honey", 1.98]], near: [["gv-rubber-plant-clay", 0.6, 0.7]] },
  { desk: "gv-desk-artist-birch", at: 0.95, chair: "gv-chair-office-cream", low: [["gv-bookshelf-low-honey", 1.02, "gv-photo-frame-cat-honey", "gv-book-stack-mixed"]], near: [["gv-monstera-clay", 2.35, 0.8]] },
  { desk: "gv-desk-dressed-1-birch", at: 2.05, chair: "gv-chair-office-mustard", low: [["gv-shelf-binders-low-honey", 1.98, "gv-lamp-table-ceramic-mustard"]], near: [["gv-umbrella-stand-mustard", 0.6, 0.6]] },
];

const FRONT: FrontGarden = {
  ground: ["cobbles", "#8b8a70"],
  // The little library for the whole village, between low hedges.
  landmark: { width: 2.6, draw(pen, x) { pen.put("gv-hedge-low-straight-deep", x + 1.3, 0.5); pen.put("gv-street-library-teal", x + 1.3, 1.95); } },
  beside: [["gv-bush-round-deep", 0.75, 0.75], ["gv-flowers-marigolds-yellow", 0.88, 1.85]],
  scenes: [
    [["gv-bench-park-walnut", 1.35, 0.75], ["gv-flowers-roses-red", 1.35, 1.85]],
    [["gv-bush-round-deep", 0.8, 0.8], ["gv-mushrooms-brown", 2.05, 0.9], ["gv-flowers-daisies-yellow", 1.35, 1.9]],
    [["gv-hedge-low-straight-deep", 1.35, 0.5], ["gv-flowers-roses-yellow", 1.35, 1.8]],
    [["gv-bush-hydrangea-violet", 0.8, 0.8], ["gv-flowers-marigolds-yellow", 1.5, 1.85]],
  ],
};
const WALLS: WallThings = { north: ["gv-bookshelf-wide-1-birch", "gv-bookshelf-wide-2-honey", "gv-planter-long-snake-honey"],
  south: ["gv-bookshelf-low-birch", "gv-planter-long-mixed-honey", "gv-bookshelf-low-honey"], spare: [["gv-armchair-mustard", 0.9, 1.5, 1], ["gv-side-table-birch", 2.1, 1.4]] };
const MIDDLE: AisleScene = { runner: "gv-runner-books-green", picture: "gv-floor-book-green", group: [["gv-pouf-knitted-mustard", -1.28, 0.75], ["gv-coffee-table-birch", 0, 0.75], ["gv-pouf-knitted-cream", 1.28, 0.75]] };
/** What the team works on, on its table. */
const WORK: readonly Loose[] = [["gv-sheet-pages", 0, 0.05], ["gv-book-stack-warm", -1.15, -0.2], ["gv-laptop-open-silver", 1.12, 0.2], ["gv-drink-coffee-cream", 1.1, -0.4]];
const YARD: YardThings = { ground: ["cobbles", "#8b8a70"], west: [["gv-bush-round-deep", 0.7, 0.65], ["gv-bench-park-walnut", 0.5, 2.1, 1]], east: [["gv-bush-round-deep", 0.7, 0.65], ["gv-flowers-roses-yellow", 0.7, 2.3]],
  deck: [["gv-bench-park-walnut", 1.2, 0.6], ["gv-planter-long-mixed-walnut", 3.5, 0.5]] };

/** A publishing house: birch desks on a deep red carpet, walls of leaves, and a tower of books with a ladder. The second look has a globe as high as a person. */
export const BOOK_TOWER_HOUSE: HouseDesign = {
  id: "book-tower", name: { en: "Book tower house", th: "บ้านหอหนังสือ" },
  looks: [
    { form: "islands", colour: "#5f7f3f", carpet: "#2f5f4a", shell: { floor: ["carpet", "#6e2a34"], wall: ["leaves", "#86a052"], outside: ["siding", "#7a9450"] } },
    { form: "row", colour: "#9a3f3a", carpet: "#7a2f38", shell: { floor: ["carpet", "#254c40"], wall: ["leaves", "#b8604a"], outside: ["siding", "#9a4540"] } },
  ],
  place: people(NORTH, SOUTH, TREATS),
  middle(pen, middle, { look }) { aisleScene(pen, middle, look ? { ...MIDDLE, runner: "gv-runner-books-red", picture: "gv-floor-book-red" } : MIDDLE); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, house) {
    teamCorner(pen, corner, house, {
      landmark: () => { pen.against("north", house.look ? "gv-giant-globe" : "gv-book-tower-red", 1.35); },
      shelf: "gv-shelf-binders-low-birch", kitchen: "honey", coffee: "gv-coffee-machine-cream", table: "gv-table-meeting-6-birch", chairs: ["gv-chair-visitor-mustard", "gv-chair-visitor-cream"],
      // Somebody always reads in the armchair.
      work: WORK, things: [["gv-armchair-mustard", 4.55, 7.9, 3], ["gv-kanban-wheels", 1.15, 6.6], ["gv-magazine-rack-birch", 0.8, 7.95]],
    });
  },
  front: (pen, front) => frontGarden(pen, front, FRONT),
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way, { look }) => gateway(pen, way, { gate: look ? "gv-gate-books-green" : "gv-gate-books-red", mat: "gv-doormat-plain-moss", light: "gv-path-lantern-mustard" }),
};
