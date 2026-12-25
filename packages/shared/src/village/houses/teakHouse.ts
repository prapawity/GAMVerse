import type { HouseDesign } from "../designTypes.js";
import { alongGarden, besideWay, drawYard, gateway, type YardThings } from "./gardens.js";
import { cornerThings, eastWall } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { drawPortrait, dress, type Loose, type Portrait } from "./portrait.js";

const LOW_DESK = "gv-coffee-table-plain-dark", MAT = "gv-mat-thai-reed-";
/** A laptop between two small things on a low desk. */
const work = (laptop: string, left: string, right: string): readonly Loose[] => [[left, -0.48, 0], [`gv-laptop-open-${laptop}`, 0, 0.05], [right, 0.5, 0.05]];

/** People who sit on the floor at low desks. */
const PEOPLE: readonly Portrait[] = [
  // Grows orchids.
  { desk: LOW_DESK, at: 0.85, chair: "gv-floor-cushion-rose", onDesk: work("rose", "gv-orchid-pink", "gv-drink-coffee-rose"), wall: [["gv-hanging-flowers-coral", 0.45], ["gv-hanging-flowers-teal", 1.35]], tall: [["gv-shelf-ladder-walnut", 2.35]], low: [["gv-chest-of-drawers-dark", 0.9, "gv-orchid-violet", "gv-orchid-pink"]], near: [[`${MAT}rose`, 1.4, 1.7], ["gv-orchid-violet", 2.4, 1.3]], beside: [["gv-peace-lily-clay", 2.45, 0.45]] },
  // Plays the ranat.
  { desk: LOW_DESK, aside: true, chair: "gv-floor-cushion-mustard", onDesk: work("mustard", "gv-pen-cup-teal", "gv-drink-teapot-teal"), wall: [["gv-picture-floating-market-gold", 1.75]], tall: [["gv-long-drum-coral", 0.45], ["gv-ranat-walnut", 1.95]], low: [["gv-ranat-walnut", 1.02]], near: [[`${MAT}teal`, 1.5, 1.9]], beside: [["gv-long-drum-coral", 2.6, 0.5]] },
  // Builds kites.
  { desk: LOW_DESK, at: 0.85, chair: "gv-floor-cushion-teal", onDesk: work("teal", "gv-pen-cup-coral", "gv-tape-dispenser-teal"), wall: [["gv-picture-rice-field-gold", 0.95]], tall: [["gv-kite-coral", 2.33]], low: [["gv-bookshelf-low-dark", 1.05, "gv-book-stack-warm", "gv-bonsai-teal"]], near: [[`${MAT}coral`, 1.4, 1.7]], beside: [["gv-kite-teal", 2.3, 0.55]] },
  // Cooks lunch.
  { desk: LOW_DESK, at: 0.85, chair: "gv-floor-cushion-coral", onDesk: work("navy", "gv-kitchen-mortar", "gv-drink-iced-thai-tea"), wall: [["gv-picture-fruit-gold", 0.75], ["gv-kitchen-spice-shelf-dark", 2.3]], tall: [["gv-kitchen-counter-walnut", 2.35, "gv-food-som-tam"]], low: [["gv-kitchen-counter-walnut", 0.6, "gv-rice-cooker-coral"], ["gv-kitchen-drawers-walnut", 1.62, "gv-food-mango-sticky-rice"]], near: [[`${MAT}moss`, 1.4, 1.7]], beside: [["gv-lotus-jar-green", 2.3, 0.55]] },
  // Weaves.
  { desk: LOW_DESK, at: 2.15, chair: "gv-floor-cushion-rose", onDesk: work("plum", "gv-notebook-rose", "gv-lamp-table-mushroom-coral"), wall: [["gv-tapestry-woven-rose", 1.9], ["gv-mask-lion-mustard", 0.55]], low: [["gv-chest-of-drawers-dark", 2.1, "gv-knitting-basket-rose"]], near: [[`${MAT}plum`, 1.6, 1.7], ["gv-elephant-toy-slate", 0.7, 0.55]] },
  // Keeps fish.
  { desk: LOW_DESK, aside: true, chair: "gv-floor-cushion-teal", onDesk: work("teal", "gv-lucky-bamboo-teal", "gv-drink-coffee-teal"), wall: [["gv-picture-koi-gold", 0.8]], tall: [["gv-aquarium-large-dark", 1.8]], low: [["gv-lotus-jar-brown", 1.55]], near: [[`${MAT}teal`, 1.5, 1.9], ["gv-turtle", 2.5, 1.6]], beside: [["gv-fern-clay", 2, 0.4]] },
];

const WALLS: WallThings = { pictures: ["gv-picture-temple-gold", "gv-picture-rice-field-gold"], north: ["gv-sideboard-dark", "gv-lotus-jar-brown", "gv-bookshelf-low-dark"],
  south: ["gv-lotus-jar-brown", "gv-planter-long-mixed-dark", "gv-lotus-jar-green"], spare: [["gv-lotus-jar-green", 0.8, 1.4], ["gv-mat-thai-reed-coral", 2.0, 1.6]] };
const YARD: YardThings = { ground: ["deck", "#a16136"], west: [["gv-lotus-jar-brown", 0.6, 0.6], ["gv-bench-park-walnut", 0.5, 2.0, 1]], east: [["gv-lotus-jar-green", 0.6, 0.6], ["gv-bush-hibiscus-red", 0.75, 2.1]],
  boards: ["deck", "#8a4c2b"], deck: [["gv-lotus-jar-green", 0.6, 0.6], ["gv-bench-park-walnut", 2.2, 0.5], ["gv-lotus-jar-brown", 3.9, 0.6]] };

/** Dark teak, cushions on the floor, orchids and lotus jars. */
export const TEAK_HOUSE: HouseDesign = {
  id: "teak", name: { en: "Teak house", th: "เรือนไม้สัก" },
  looks: [
    { form: "court", colour: "#8a4a2c", carpet: "#8a4c2b", shell: { floor: ["planks", "#a8683e"], wall: ["wood", "#7d4327"], outside: ["wood", "#7a4024"] } },
    { form: "step", colour: "#2f6a63", carpet: "#5f4a30", shell: { floor: ["planks", "#94643f"], wall: ["wood", "#2f6a63"], outside: ["wood", "#2b5f5a"] } },
  ],
  place: (pen, place) => drawPortrait(pen, place, PEOPLE),
  middle: (pen, middle) => alongWalls(pen, middle, WALLS),
  corner(pen, corner, { style: { carpet } }) {
    const { deep } = corner, x = 2.7, z = deep ? 3.7 : 2.75;
    pen.hang("gv-wall-lanterns-red", 1.6); pen.hang("gv-picture-temple-gold", 3.95);
    dress(pen, pen.against("north", "gv-kitchen-counter-walnut", 0.6), ["gv-kettle-coral"]);
    dress(pen, pen.against("north", "gv-sideboard-dark", 3.6), ["gv-orchid-pink", "gv-orchid-violet"]);
    pen.put("gv-bird-of-paradise-clay", 4.85, 1.2);
    // A raised floor to sit together, two low tables side by side.
    pen.rug(["deck", carpet], x, z, 4.7, 3.4);
    const left = pen.put(LOW_DESK, x - 0.76, z), right = pen.put(LOW_DESK, x + 0.76, z);
    dress(pen, left, ["gv-tea-set-teal"]); dress(pen, right, ["gv-laptop-open-rose", "gv-food-mango-sticky-rice"]);
    const cushions = ["gv-floor-cushion-rose", "gv-floor-cushion-teal", ...(deep ? ["gv-floor-cushion-mustard"] : [])], step = deep ? 1.1 : 1.5;
    cushions.forEach((cushion, i) => { const off = (i - (cushions.length - 1) / 2) * step; pen.put(cushion, x + off, z - 0.98, 0); pen.put(cushion, x - off, z + 0.98, 2); });
    eastWall(pen, corner, [["gv-board-cork-walnut", 3], ["gv-mask-lion-mustard", 4.6]]);
    if (!deep) return;
    pen.put("gv-lotus-jar-brown", 1.75, 0.55); eastWall(pen, corner, [["gv-picture-rice-field-gold", 6.8]]);
    // A basin with lotus, as in the open middle of an old house.
    pen.rug(["water"], 4.3, 6.8, 1.5, 1.8); pen.put("gv-lotus-pink", 4.3, 6.8);
    cornerThings(pen, corner, [["gv-lotus-jar-green", 4.6, 8.25], ["gv-whiteboard-easel-walnut", 0.7, 7.0], ["gv-areca-palm-clay", 0.6, 8.2]]);
  },
  front(pen, front) {
    const scene = 2.9;
    alongGarden(pen, front, 0.7, ["gv-lotus-jar-brown", "gv-bush-hibiscus-red", "gv-flowers-marigolds-yellow", "gv-lotus-jar-green", "gv-bush-hibiscus-pink"], { scene, sceneEast: 1.7 });
    alongGarden(pen, front, 2.2, ["gv-fence-bamboo-straight"], { air: 0, scene, sceneEast: 1.7 });
    if (front.east) pen.rug(["slabs"], front.east[0] + 0.7, 1.2, 1.4, 1.8);
    besideWay(pen, front, [["gv-tree-frangipani-white", 1.35, 1.5]], [["gv-spirit-house-gold", 0.7, 1]]);
  },
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way) => gateway(pen, way, { gate: "gv-arch-roses-mustard", mat: "gv-doormat-plain-walnut", light: "gv-path-light-mustard" }),
};
