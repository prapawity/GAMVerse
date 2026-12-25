import type { HouseDesign } from "../designTypes.js";
import { tableWithSeats } from "../scenes.js";
import { alongGarden, besideWay, drawYard, gateway, type YardThings } from "./gardens.js";
import { cornerThings, eastWall } from "./houseParts.js";
import { aisleRunner, alongWalls, type WallThings } from "./middles.js";
import { drawPortrait, dress, type Portrait } from "./portrait.js";

const SEAT = "gv-chair-task-coral", LOGS = "gv-log-basket-honey", TREATS = ["gv-drink-coffee-coral", "gv-drink-mug-coral", "gv-food-cookies", "gv-food-pancakes", "gv-small-fern-clay"];

/** People who like the woods. */
const PEOPLE: readonly Portrait[] = [
  // Chops the wood for the stove.
  { desk: "gv-desk-dressed-1-walnut", at: 0.9, chair: SEAT, wall: [["gv-window-snow-honey", 0.9], ["gv-lamp-wall-lantern-black", 2.4]], tall: [[LOGS, 2.35]], low: [[LOGS, 0.7]], near: [["gv-dog-sleeping-collie", 2.33, 1.05]], beside: [["gv-pet-bowls-teal", 2.3, 0.35]] },
  // Knows every mushroom.
  { desk: "gv-desk-ledger-walnut", at: 2.0, chair: SEAT, wall: [["gv-poster-mushrooms-teal", 2.0], ["gv-hanging-fern-cream", 0.6]], tall: [["gv-side-table-stump-oak", 0.6, "gv-terrarium-brass"]], low: [["gv-planter-long-mixed-walnut", 1.95]], near: [["gv-seedling-tray", 0.7, 1.6]], beside: [["gv-monstera-basket", 0.6, 0.5]] },
  // Reads by the fire.
  { desk: "gv-desk-writing-walnut", aside: true, chair: SEAT, onDesk: [["gv-laptop-open-mustard", 0, 0]], wall: [["gv-picture-leaf-honey", 0.5]], tall: [["gv-bookshelf-wide-1-walnut", 1.95]], low: [["gv-bookshelf-low-walnut", 1.05, "gv-book-stack-mixed", "gv-lamp-table-stained-glass-teal"]], near: [["gv-lamp-floor-mustard", 2.6, 1.1]], beside: [[LOGS, 1.75, 0.35]] },
  // Feeds the squirrels.
  { desk: "gv-desk-dressed-3-walnut", at: 0.9, chair: SEAT, wall: [["gv-clock-cuckoo-honey", 0.9]], tall: [["gv-bookshelf-narrow-1-walnut", 2.38]], low: [["gv-bookshelf-low-walnut", 1.05, "gv-food-fruit-bowl", "gv-squirrel"]], near: [["gv-squirrel", 2.3, 1.4]], beside: [["gv-calathea-clay", 2.35, 0.45]] },
  // Sleeps in a tent at weekends.
  { desk: "gv-desk-dressed-2-walnut", at: 2.0, chair: SEAT, wall: [["gv-wall-shelf-ropes-walnut", 2.0], ["gv-wall-guitar-honey", 0.6]], low: [["gv-suitcases-coral", 1.95]], near: [["gv-rug-sheepskin-cream", 1.9, 2.0], ["gv-yoga-basket", 0.55, 0.55]] },
  // Drinks tea and knits.
  { desk: "gv-desk-dressed-4-walnut", at: 0.9, chair: SEAT, wall: [["gv-tapestry-woven-coral", 0.95], ["gv-wall-shelf-tea-walnut", 2.1]], tall: [[LOGS, 2.35]], low: [["gv-coffee-table-tray-walnut", 0.9]], near: [["gv-knitting-basket-coral", 2.4, 1.3]], beside: [[LOGS, 2.35, 0.35]] },
];

const WALLS: WallThings = { pictures: ["gv-picture-leaf-honey", "gv-poster-mushrooms-mustard"], north: ["gv-bookshelf-low-walnut", "gv-log-basket-honey", "gv-planter-long-mixed-walnut"],
  south: ["gv-log-basket-honey", "gv-planter-long-mixed-walnut", "gv-log-basket-honey", "gv-bookshelf-low-walnut"], spare: [["gv-fern-clay", 0.8, 1.4], ["gv-side-table-stump-oak", 2.0, 1.6]] };
const YARD: YardThings = { ground: ["gravel"], west: [["gv-mushrooms", 0.7, 0.6], ["gv-fallen-log", 0.95, 2.0]], east: [["gv-mushrooms", 0.7, 0.6], ["gv-fern-clay", 0.7, 2.1]],
  deck: [["gv-rocking-chair-walnut", 0.8, 1.0, 1], ["gv-side-table-stump-oak", 1.9, 0.9], ["gv-log-basket-honey", 3.0, 0.4], ["gv-fern-clay", 4.3, 0.8]] };

/** Green boards, logs and a stove: a cabin in the forest. */
export const FOREST_CABIN: HouseDesign = {
  id: "forest-cabin", name: { en: "Forest cabin", th: "กระท่อมกลางป่า" },
  looks: [
    { form: "step", colour: "#4c7d45", carpet: "#35603a", shell: { floor: ["planks", "#b98552"], wall: ["wood", "#4f7843"], outside: ["wood", "#7c5232"] } },
    { form: "islands", colour: "#b5702c", carpet: "#7b3f22", shell: { floor: ["planks", "#a9794b"], wall: ["wood", "#b26a2c"], outside: ["wood", "#8a4a24"] } },
  ],
  place: (pen, place) => drawPortrait(pen, place, PEOPLE, TREATS),
  middle(pen, middle) { aisleRunner(pen, middle, "gv-rug-runner-coral"); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, { style: { carpet } }) {
    const { deep } = corner, x = deep ? 2.6 : 1.95, z = deep ? 4.4 : 3.1;
    dress(pen, pen.against("north", "gv-kitchen-counter-walnut", 0.55), ["gv-kettle-coral"]);
    pen.hang("gv-board-chalk-honey", 2.2); pen.against("north", LOGS, 1.68); pen.against("north", LOGS, 2.9);
    // The stove on its stones, with a bear in front of it.
    pen.rug(["slabs", "#a79c92"], 4, 0.6, 2.4, 1.2);
    pen.against("north", "gv-wood-stove-coral", 4.1); pen.put("gv-rug-bear-brown", 4.05, 2.05); pen.put("gv-snake-plant-clay", 4.95, 0.4);
    pen.rug(["plush", carpet], x, z, 3.8, 3.2, { shape: "round" });
    tableWithSeats(pen, "gv-table-meeting-round-dressed-walnut", x, z, ["gv-cafe-chair-ladder-coral"], [1, 1, 1, 1]);
    eastWall(pen, corner, [["gv-tapestry-woven-coral", 2.4], ["gv-clock-cuckoo-honey", 4.2]]);
    if (!deep) return;
    eastWall(pen, corner, [["gv-wall-shelf-ropes-walnut", 6.7]]);
    cornerThings(pen, corner, [["gv-lamp-floor-mustard", 4.75, 5.7], ["gv-rocking-chair-walnut", 4.45, 6.7, 3], ["gv-knitting-basket-coral", 4.6, 7.8], ["gv-bench-cushioned-walnut", 0.45, 6.85, 1], [LOGS, 0.7, 8.15]]);
  },
  front(pen, front) {
    const scene = 4.2;
    alongGarden(pen, front, 0.7, ["gv-bush-round-deep", "gv-mushrooms", "gv-bush-berries-red", "gv-tall-grass-green", "gv-rocks-mossy", "gv-bush-round-deep", "gv-flowers-daisies-white"], { scene, sceneEast: 1.7 });
    alongGarden(pen, front, 2.2, ["gv-fence-rail-straight-walnut"], { air: 0, scene, sceneEast: 1.7 });
    // A place to tell stories in the evening.
    if (front.west[1] - front.west[0] > scene) pen.rug(["soil"], front.west[1] - 2.05, 1.2, 3.9, 2, { shape: "round" });
    besideWay(pen, front, [["gv-fallen-log", 1.25, 1.4], ["gv-campfire", 3.15, 1.1]], [["gv-tree-pine-deep", 0.85, 1.5]]);
  },
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way) => gateway(pen, way, { gate: "gv-hedge-arch-white", mat: "gv-doormat-plain-moss", light: "gv-path-light-coral" }),
};
