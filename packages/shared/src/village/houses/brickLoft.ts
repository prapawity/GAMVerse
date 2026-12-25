import type { HouseDesign } from "../designTypes.js";
import { tableWithSeats } from "../scenes.js";
import { alongGarden, beds, besideWay, drawYard, gateway, type YardThings } from "./gardens.js";
import { cornerThings, eastWall } from "./houseParts.js";
import { aisleLines, alongWalls, type WallThings } from "./middles.js";
import { drawPortrait, dress, type Portrait } from "./portrait.js";

const SEAT = "gv-chair-task-mustard", STOOL = "gv-stool-drafting-mustard", TREATS = ["gv-drink-coffee-mustard", "gv-drink-coffee-to-go-coral", "gv-food-donuts", "gv-drink-can-tomato", "gv-food-sandwich"];

/** People who build things. */
const PEOPLE: readonly Portrait[] = [
  // Keeps the servers running.
  { desk: "gv-desk-coder-walnut", at: 0.9, chair: "gv-chair-boss-cognac", wall: [["gv-neon-bolt-yellow", 0.9]], tall: [["gv-server-rack-teal", 2.35]], low: [["gv-shelf-binders-low-walnut", 1.1, "gv-router-teal", "gv-robot-toy-coral"]], near: [["gv-computer-tower-teal", 2.4, 1.6]], beside: [["gv-rubber-plant-clay", 2.45, 0.45]] },
  // Prints ducks.
  { desk: "gv-desk-dressed-4-walnut", at: 2.0, chair: SEAT, wall: [["gv-wall-shelf-toys-walnut", 2.0], ["gv-poster-dino-mustard", 0.6]], tall: [["gv-printer-3d-duck-orange", 0.6]], low: [["gv-archive-boxes-kraft", 2.2]], near: [["gv-rubber-duck-yellow", 0.6, 1.5]], beside: [["gv-printer-3d-duck-orange", 0.6, 0.55]] },
  // Draws houses.
  { desk: "gv-desk-drawing-walnut", at: 0.95, chair: STOOL, wall: [["gv-picture-blueprint-honey", 0.95], ["gv-calendar-coral", 2.4]], low: [["gv-chest-of-drawers-walnut", 1.0, "gv-book-stack-cool", "gv-small-pilea-clay"]], near: [["gv-lamp-tripod-mustard", 2.45, 0.6]] },
  // Works with wood.
  { desk: "gv-desk-dressed-1-walnut", aside: true, chair: SEAT, wall: [["gv-wall-bulbs-warm", 1.5]], tall: [["gv-workbench-oak", 1.7]], low: [["gv-bookshelf-low-walnut", 1.02, "gv-ship-in-bottle-coral", "gv-block-tower"]], near: [["gv-music-box-teal", 2.45, 1.6]], beside: [["gv-archive-boxes-kraft", 2.1, 0.5]] },
  // Teaches a robot to walk.
  { desk: "gv-desk-standing-dressed-walnut", at: 0.94, chair: STOOL, wall: [["gv-picture-abstract-honey", 0.95]], low: [["gv-bookshelf-low-walnut", 1.1, "gv-robot-toy-teal", "gv-robot-toy-coral", "gv-trophy-gold"]], near: [["gv-robot-helper-coral", 2.41, 0.6], ["gv-robot-toy-mustard", 2.4, 1.5]] },
  // Skates to the office.
  { desk: "gv-desk-dressed-2-walnut", at: 2.0, chair: SEAT, wall: [["gv-skate-deck-wave-teal", 0.45], ["gv-skate-deck-cat-mustard", 1.25], ["gv-poster-vinyl-coral", 2.3]], low: [["gv-bookshelf-low-walnut", 1.95, "gv-speaker-pair-teal", "gv-headphones-stand-coral"]], near: [["gv-boombox-coral", 0.6, 0.5], ["gv-dog-sitting-shiba", 0.6, 1.3]] },
];

const WALLS: WallThings = { pictures: ["gv-picture-blueprint-honey", "gv-board-cork-honey"], north: ["gv-bookshelf-low-walnut", "gv-planter-long-snake-walnut", "gv-rolling-drawers-teal", "gv-workbench-honey"],
  south: ["gv-planter-long-snake-walnut", "gv-shelf-binders-low-walnut", "gv-record-crate-walnut", "gv-planter-long-mixed-walnut"], spare: [["gv-rubber-plant-clay", 0.8, 1.5], ["gv-pouf-knitted-mustard", 2.0, 1.5]] };
const YARD: YardThings = { ground: ["cobbles"], west: [["gv-planter-square-grass-basket", 0.6, 0.6], ["gv-bench-park-walnut", 0.5, 2.0, 1]], east: [["gv-planter-square-grass-basket", 0.6, 0.6], ["gv-bush-round-deep", 0.7, 2.2]],
  deck: [["gv-picnic-table-walnut", 1.4, 1.1], ["gv-planter-long-mixed-walnut", 3.8, 0.5]] };

/** Red brick, dark wood and a workbench: the workshop of people who make things. */
export const BRICK_LOFT: HouseDesign = {
  id: "brick-loft", name: { en: "Brick loft", th: "ลอฟต์อิฐแดง" },
  looks: [
    { form: "islands", colour: "#b0503a", carpet: "#3f5f78", shell: { floor: ["concrete", "#b3a89f"], wall: ["brick", "#ad4a38"], outside: ["brick", "#9f4636"] } },
    { form: "middle", colour: "#3f6b4f", carpet: "#a5632f", shell: { floor: ["concrete", "#b0a894"], wall: ["brick", "#46704f"], outside: ["brick", "#3f6549"] } },
  ],
  place: (pen, place) => drawPortrait(pen, place, PEOPLE, TREATS),
  middle(pen, middle) { aisleLines(pen, middle, ["concrete", "#d3a850"]); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, { style: { carpet } }) {
    const { deep } = corner, x = 2.7, z = deep ? 3.9 : 2.95;
    pen.rug(["carpet", carpet], x, z, 4.4, 3.1);
    dress(pen, pen.against("north", "gv-cafe-counter-short-walnut", 0.6), ["gv-coffee-machine-coral"]);
    pen.hang("gv-board-cork-honey", 1.95); dress(pen, pen.against("north", "gv-rolling-drawers-teal", 1.7), ["gv-letter-tray-coral"]);
    pen.hang("gv-wall-bulbs-warm", 3.6); pen.against("north", "gv-workbench-honey", 3.92);
    tableWithSeats(pen, "gv-table-meeting-6-dressed-walnut", x, z, ["gv-chair-visitor-mustard"], deep ? [2, 1, 2, 1] : [2, 0, 2, 0]);
    eastWall(pen, corner, [["gv-picture-blueprint-honey", 2.6], ["gv-wall-bicycle-teal", 4.4]]);
    if (!deep) return;
    eastWall(pen, corner, [["gv-pennant-team-mustard", 7]]);
    // The robot that greets visitors.
    pen.rug(["plush", "#d99a2b"], 4.35, 6.8, 1.6, 1.5, { shape: "round" });
    cornerThings(pen, corner, [["gv-robot-helper-teal", 4.35, 6.8], ["gv-rubber-plant-clay", 4.75, 8.3], ["gv-coat-rack-walnut", 0.7, 7], ["gv-umbrella-stand-teal", 0.5, 8.25]]);
  },
  front(pen, front) {
    const scene = 3;
    beds(pen, front, ["cobbles"], 0.1, 2.2);
    alongGarden(pen, front, 0.6, ["gv-planter-long-mixed-walnut", "gv-bicycle-teal", "gv-planter-long-snake-walnut", "gv-sorting-bins", "gv-planter-long-lavender-walnut", "gv-scooter-mustard"], { air: 0.5, scene });
    // A tuk-tuk waits for its repair.
    besideWay(pen, front, [["gv-tuk-tuk-coral", 1.4, 1.2]], [["gv-mailbox-coral", 0.65, 0.7], ["gv-fire-hydrant-coral", 0.6, 1.75]]);
  },
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way) => gateway(pen, way, { gate: "gv-arch-stone-cream", mat: "gv-doormat-plain-walnut", light: "gv-path-light-mustard" }),
};
