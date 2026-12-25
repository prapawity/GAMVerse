import type { HouseDesign } from "../designTypes.js";
import { aisleScene, people, type AisleScene } from "./aisleScenes.js";
import { alongGarden, besideWay, drawYard, type YardThings } from "./gardens.js";
import { cornerThings, eastWall } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { dress, type Portrait } from "./portrait.js";
import { COFFEE, inColours, laneGate, teamTable, type Swaps } from "./setOneParts.js";

const SEAT = "gv-chair-task-cream", LOGS = "gv-log-basket-walnut", TREATS = ["gv-drink-coffee-coral", "gv-small-fern-clay", "gv-drink-mug-coral", "gv-notebook-mustard"];

/** The people who look after a forest: who sits at the north wall. */
const NORTH: readonly Portrait[] = [
  // Counts the trees.
  { desk: "gv-desk-dressed-2-honey", at: 0.95, chair: SEAT, wall: [["gv-picture-mountains-white", 0.95]], tall: [["gv-bookshelf-narrow-1-honey", 2.4]] },
  // Knows every mushroom.
  { desk: "gv-desk-ledger-honey", at: 2.05, chair: SEAT, wall: [["gv-poster-mushrooms-teal", 2.05]], tall: [["gv-side-table-stump-birch", 0.6, "gv-terrarium-brass"]] },
  // Reads what others found out.
  { desk: "gv-desk-writing-honey", aside: true, chair: SEAT, onDesk: [["gv-laptop-open-mustard", 0, 0]], wall: [["gv-picture-leaf-white", 0.45]], tall: [["gv-bookshelf-wide-1-honey", 1.95]] },
  // Plans the paths.
  { desk: "gv-desk-dressed-4-honey", at: 0.95, chair: SEAT, wall: [["gv-board-cork-honey", 1.0]], tall: [["gv-filing-cabinet-4-coral", 2.42]] },
  // Watches the birds.
  { desk: "gv-desk-dressed-3-honey", at: 2.05, chair: SEAT, wall: [["gv-window-snow-white", 2.05]], near: [["gv-telescope-coral", 0.68, 0.8]] },
  // Sows young trees.
  { desk: "gv-desk-plants-honey", at: 0.95, chair: SEAT, wall: [["gv-wall-shelf-plants-honey", 0.95]], tall: [["gv-shelf-ladder-honey", 2.35]] },
  // Is always on time.
  { desk: "gv-desk-dressed-1-honey", at: 2.05, chair: SEAT, wall: [["gv-clock-cuckoo-walnut", 2.05]], tall: [["gv-filing-cabinet-2-coral", 0.6, "gv-photo-frame-hills-honey"]] },
  // Paints animals.
  { desk: "gv-desk-artist-honey", at: 0.95, chair: SEAT, wall: [["gv-picture-elephants-white", 0.95]], near: [["gv-monstera-basket", 2.35, 0.75]] },
];
/** Who sits at the south wall and looks at us. */
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-1-honey", at: 0.95, chair: SEAT, low: [["gv-planter-long-mixed-honey", 1.03]], near: [["gv-dog-sleeping-collie", 2.37, 1.1]] },
  { desk: "gv-desk-dressed-4-honey", at: 2.05, chair: SEAT, low: [["gv-shelf-binders-low-honey", 1.98, "gv-small-monstera-clay"]], near: [["gv-lamp-floor-cream", 0.6, 0.55]] },
  // Takes the guitar to the fire.
  { desk: "gv-desk-ledger-honey", at: 0.95, chair: SEAT, low: [["gv-bookshelf-low-honey", 1.05, "gv-book-stack-mixed", "gv-photo-frame-hills-honey"]], near: [["gv-guitar-acoustic-walnut", 2.4, 0.55]] },
  { desk: "gv-desk-dressed-2-honey", at: 2.05, chair: SEAT, low: [["gv-chest-of-drawers-honey", 2.05, "gv-terrarium-brass"]], near: [["gv-calathea-basket", 0.6, 0.75]] },
  // Goes walking on Friday afternoon.
  { desk: "gv-desk-coder-honey", at: 0.95, chair: SEAT, low: [["gv-suitcases-coral", 1.05]], near: [["gv-rubber-plant-basket", 2.4, 0.65]] },
  { desk: "gv-desk-dressed-3-honey", at: 2.05, chair: SEAT, low: [[LOGS, 1.9]], near: [["gv-lamp-tripod-cream", 0.6, 0.6]] },
  { desk: "gv-desk-bureau-honey", at: 0.95, chair: SEAT, onDesk: [["gv-laptop-open-silver", 0, 0.15]], low: [["gv-shelf-binders-low-honey", 1.0]], near: [["gv-monstera-basket", 2.35, 0.75]] },
  { desk: "gv-desk-plants-honey", at: 2.05, chair: SEAT, low: [["gv-planter-long-snake-honey", 1.98]], near: [["gv-snake-plant-basket", 0.7, 0.6]] },
];
/** The second house looks like the wood in autumn. */
const AUTUMN: Swaps = { honey: "birch", cream: "mustard", coral: "teal" };
const PLACES = [people(NORTH, SOUTH, TREATS), people(inColours(NORTH, AUTUMN), inColours(SOUTH, AUTUMN), TREATS)] as const;

const WALLS: WallThings = { pictures: ["gv-picture-mountains-white", "gv-picture-leaf-white"], north: ["gv-shelf-binders-low-honey", LOGS, "gv-bookshelf-low-honey"],
  south: ["gv-planter-long-mixed-honey", "gv-bookshelf-low-honey", LOGS, "gv-planter-long-snake-honey"], spare: [["gv-side-table-stump-birch", 1.9, 1.3, 0], ["gv-monstera-basket", 0.8, 1.4]] };
/** Stumps to sit on for a moment. */
const STUMPS: AisleScene["group"] = [["gv-side-table-stump-birch", -0.95, 0.75], ["gv-fern-basket", 0, 0.7], ["gv-side-table-stump-birch", 0.95, 0.75]];
const MIDDLES: readonly AisleScene[] = [{ runner: "gv-rug-runner-coral", picture: "gv-rug-runner-coral", group: STUMPS }, { runner: "gv-rug-runner-mustard", picture: "gv-rug-runner-mustard", group: STUMPS }];
const YARD: YardThings = { ground: ["gravel"], west: [["gv-fern-clay", 0.7, 0.7], ["gv-fallen-log", 0.5, 2.0, 1]], east: [["gv-fern-clay", 0.7, 0.7], ["gv-mushrooms", 0.75, 2.1]],
  deck: [["gv-rocking-chair-honey", 0.8, 1.0, 1], ["gv-side-table-stump-birch", 1.95, 0.9], ["gv-rocking-chair-honey", 3.1, 1.0, 3], ["gv-planter-long-mixed-honey", 4.4, 0.5]] };

/** A log house with a carpet like moss, and an oak that grows in the middle of it. */
export const FOREST_CABIN: HouseDesign = {
  id: "forest-cabin", name: { en: "Forest cabin", th: "กระท่อมกลางป่า" },
  looks: [
    { form: "step", colour: "#4c7d45", carpet: "#8f3f2c", shell: { floor: ["carpet", "#304d2e"], wall: ["wood", "#8a5a34"], outside: ["wood", "#7c5232"] } },
    { form: "islands", colour: "#b5702c", carpet: "#2f5a4c", shell: { floor: ["carpet", "#5b2f33"], wall: ["wood", "#c07a34"], outside: ["wood", "#a8602a"] } },
  ],
  place: (pen, place, house) => PLACES[house.look]!(pen, place, house),
  middle(pen, middle, { look }) { aisleScene(pen, middle, MIDDLES[look]!); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, { people: count, look, style: { carpet } }) {
    const { deep } = corner, wood = look ? "birch" : "honey";
    // The oak with a bench around it; the second house keeps a tent for the nights in the forest, or has a stove where the corner is small.
    if (!look) pen.put("gv-indoor-oak", 1.4, 0.92);
    else if (deep) pen.put("gv-tent-teal", 1.4, 1.25);
    else { pen.against("north", "gv-wood-stove-teal", 1.9); pen.against("north", LOGS, 0.65); }
    pen.hang("gv-wall-tv-chart", 3.95); dress(pen, pen.against("north", `gv-shelf-binders-low-${wood}`, 3.95), deep ? ["gv-small-fern-clay"] : COFFEE);
    teamTable(pen, corner, count, { wood, chairs: ["gv-chair-visitor-cream", "gv-chair-visitor-mustard"], carpet: ["plush", carpet], z: 4.4, things: [["gv-sheet-trail-map", 0, 0], ["gv-laptop-open-silver", 1.0, 0.25], ["gv-drink-teapot-coral", -1.0, -0.25], ["gv-drink-mug-coral", -0.95, 0.3]] });
    eastWall(pen, corner, [["gv-tapestry-woven-coral", 2.6], ["gv-clock-cuckoo-honey", 4.4]]);
    if (!deep) return;
    dress(pen, pen.put(`gv-kitchen-counter-wide-${look ? "white" : "honey"}`, 4.1, 7.0), ["gv-coffee-machine-coral", "gv-food-fruit-bowl"]);
    cornerThings(pen, corner, [["gv-armchair-cream", 4.55, 8.3, 3], ["gv-flip-chart-coral", 0.75, 6.95], [LOGS, 0.7, 8.35]]);
  },
  front(pen, front, { look }) {
    const scene = 4.4;
    alongGarden(pen, front, 0.7, ["gv-bush-round-deep", "gv-fern-clay", "gv-bush-berries-red", "gv-flowers-daisies-white", "gv-rocks-mossy"], { scene, sceneEast: 1.9 });
    alongGarden(pen, front, 2.15, ["gv-fence-rail-straight-honey"], { air: 0, scene, sceneEast: 1.9 });
    besideWay(pen, front, [["gv-sculpture-owl-walnut", 1.0, 1.7], ["gv-fallen-log", 3.1, 1.75], ["gv-bush-berries-red", 2.7, 0.65]], [[look ? "gv-tree-maple-orange" : "gv-tree-pine-deep", look ? 1.35 : 1.1, 1.5]]);
  },
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way, { look }) => laneGate(pen, way, look ? "log-orange" : "log-green", look ? "walnut" : "moss"),
};
