import type { HouseDesign } from "../designTypes.js";
import { aisleScene, people, type AisleScene } from "./aisleScenes.js";
import { alongGarden, beds, besideWay, drawYard, type YardThings } from "./gardens.js";
import { coffeeCounter, cornerThings, eastWall } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { dress, type Portrait } from "./portrait.js";
import { COFFEE, inColours, laneGate, teamTable, type Swaps } from "./setOneParts.js";

const SEAT = "gv-chair-office-mustard", TREATS = ["gv-drink-coffee-navy", "gv-small-snake-plant-white", "gv-drink-mug-coral", "gv-notebook-teal"];

/** The people who measure the sky: who sits at the north wall. */
const NORTH: readonly Portrait[] = [
  // Photographs the moon.
  { desk: "gv-desk-dressed-2-white", at: 0.95, chair: SEAT, wall: [["gv-picture-moon-white", 0.95]], tall: [["gv-bookshelf-narrow-1-white", 2.4]] },
  // Keeps the clocks of the world.
  { desk: "gv-desk-ledger-white", at: 1.95, chair: SEAT, wall: [["gv-clock-world-white", 1.65]], near: [["gv-snake-plant-navy", 0.6, 0.45]] },
  // Tests dust from far away.
  { desk: "gv-desk-dressed-1-white", aside: true, chair: SEAT, wall: [["gv-poster-planet-coral", 2.0]], tall: [["gv-science-table-white", 2.0]] },
  // Computes the orbits.
  { desk: "gv-desk-coder-white", at: 0.95, chair: SEAT, wall: [["gv-clock-digital-ice", 0.95]], tall: [["gv-server-rack-coral", 2.35]] },
  // Has a telescope of her own.
  { desk: "gv-desk-dressed-4-white", at: 2.05, chair: SEAT, wall: [["gv-window-night-white", 1.7]], near: [["gv-telescope-navy", 0.62, 1.25]] },
  // Draws the maps of the stars.
  { desk: "gv-desk-drawing-white", at: 0.95, chair: "gv-stool-drafting-mustard", wall: [["gv-picture-retro-sun-white", 0.95]], tall: [["gv-filing-cabinet-4-coral", 2.42]] },
  // Writes about it for the newspaper.
  { desk: "gv-desk-dressed-3-white", at: 2.05, chair: SEAT, wall: [["gv-board-cork-white", 1.95]], tall: [["gv-side-table-white", 0.55, "gv-globe"]] },
  // Goes to the mountains to see more.
  { desk: "gv-desk-writing-white", at: 0.95, chair: SEAT, onDesk: [["gv-laptop-open-silver", 0, 0]], wall: [["gv-picture-mountains-white", 0.95]], near: [["gv-fiddle-leaf-fig-white", 2.4, 0.6]] },
];
/** Who sits at the south wall and looks at us. */
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-4-white", at: 0.95, chair: SEAT, low: [["gv-bookshelf-low-white", 1.05, "gv-globe", "gv-lamp-table-ceramic-cream"]], near: [["gv-monstera-white", 2.35, 0.75]] },
  { desk: "gv-desk-dressed-2-white", at: 2.05, chair: SEAT, low: [["gv-shelf-binders-low-white", 1.98]], near: [["gv-lamp-floor-coral", 0.6, 0.55]] },
  // The cat of the house sleeps by day.
  { desk: "gv-desk-ledger-white", at: 0.95, chair: SEAT, low: [["gv-planter-long-snake-white", 1.03]], near: [["gv-cat-sitting-siamese", 2.35, 1.1]] },
  { desk: "gv-desk-coder-white", at: 2.05, chair: SEAT, low: [["gv-bookshelf-low-white", 1.98, "gv-book-stack-cool", "gv-hourglass-coral"]], near: [["gv-rubber-plant-white", 0.6, 0.65]] },
  { desk: "gv-desk-dressed-1-white", at: 0.95, chair: SEAT, low: [["gv-shelf-binders-low-white", 1.0, "gv-camera-navy"]], near: [["gv-telescope-navy", 2.35, 0.75]] },
  { desk: "gv-desk-drawing-white", at: 2.0, chair: "gv-stool-drafting-mustard", low: [["gv-chest-of-drawers-white", 2.05, "gv-globe"]], near: [["gv-lamp-tripod-cream", 0.6, 0.6]] },
  { desk: "gv-desk-dressed-3-white", at: 0.95, chair: SEAT, low: [["gv-planter-long-mixed-white", 1.03]], near: [["gv-snake-plant-navy", 2.4, 0.5]] },
  { desk: "gv-desk-artist-white", at: 2.05, chair: SEAT, low: [["gv-archive-boxes-white", 2.1]], near: [["gv-fiddle-leaf-fig-white", 0.6, 0.65]] },
];
/** The second house looks at the planets. */
const PLANETS: Swaps = { mustard: "cream", coral: "mustard" };
const PLACES = [people(NORTH, SOUTH, TREATS), people(inColours(NORTH, PLANETS), inColours(SOUTH, PLANETS), TREATS)] as const;

const WALLS: WallThings = { pictures: ["gv-picture-moon-white", "gv-window-night-white"], north: ["gv-shelf-binders-low-white", "gv-planter-long-snake-white", "gv-bookshelf-low-white"],
  south: ["gv-bookshelf-low-white", "gv-planter-long-snake-white", "gv-shelf-binders-low-white"], spare: [["gv-table-stand-up-dressed-white", 1.5, 1.1], ["gv-fiddle-leaf-fig-white", 0.6, 2.0]] };
/** A place to explain something. */
const GLOBE: AisleScene["group"] = [["gv-pouf-knitted-mustard", -1.05, 0.8], ["gv-table-stand-up-dressed-white", 0, 0.85], ["gv-pouf-knitted-mustard", 1.05, 0.8]];
const MIDDLES: readonly AisleScene[] = [{ runner: "gv-runner-stars-navy", picture: "gv-floor-sun-navy", group: GLOBE }, { runner: "gv-runner-stars-petrol", picture: "gv-floor-sun-petrol", group: GLOBE }];
const YARD: YardThings = { ground: ["gravel", "#a3a9c4"], west: [["gv-bush-hydrangea-blue", 0.7, 0.7], ["gv-bench-park-white", 0.5, 2.3, 1]], east: [["gv-bush-hydrangea-blue", 0.7, 0.7], ["gv-planter-square-topiary-navy", 0.65, 2.2]],
  boards: ["deck", "#c9cfe6"], deck: [["gv-telescope-white", 0.8, 1.1], ["gv-deck-chair-navy", 2.1, 1.1], ["gv-deck-chair-navy", 3.3, 1.1]] };

/** A blue house with white desks. The large telescope stands in its middle, straight before the door. */
export const OBSERVATORY: HouseDesign = {
  id: "observatory", name: { en: "Observatory", th: "หอดูดาว" },
  looks: [
    { form: "court", colour: "#3a4fa0", carpet: "#4a5fc0", shell: { floor: ["carpet", "#34468c"], wall: ["dots", "#5068c4"], outside: ["siding", "#3d52a0"] } },
    { form: "row", colour: "#2a7480", carpet: "#2f8a94", shell: { floor: ["carpet", "#245a66"], wall: ["dots", "#35909c"], outside: ["siding", "#2f7f8b"] } },
  ],
  place: (pen, place, house) => PLACES[house.look]!(pen, place, house),
  middle(pen, middle, { look }) { aisleScene(pen, middle, MIDDLES[look]!); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, { people: count, look, style: { carpet } }) {
    const { deep } = corner;
    // The landmark: a telescope as high as the wall, or the sun with its planets.
    if (look && deep) pen.put("gv-orrery-petrol", 1.45, 1.15); else pen.put(look ? "gv-telescope-big-navy" : "gv-telescope-big-white", 1.45, deep ? 0.95 : 0.88);
    pen.hang("gv-wall-tv-chart", 3.98); dress(pen, pen.against("north", "gv-shelf-binders-low-white", 3.98), deep ? ["gv-globe"] : COFFEE);
    teamTable(pen, corner, count, { wood: "white", chairs: ["gv-chair-visitor-mustard"], carpet: ["plush", carpet], round: true, z: 4.5, things: [["gv-sheet-star-chart", 0, 0], ["gv-laptop-open-silver", -1.0, 0.25], ["gv-globe", 1.05, -0.2], ["gv-drink-coffee-navy", -1.0, -0.35]] });
    eastWall(pen, corner, [["gv-poster-planet-navy", 2.8], ["gv-tapestry-moon", 4.6]]);
    if (!deep) return;
    coffeeCounter(pen, corner, "gv-kitchen-counter-wide-navy", 4.1, 6.8, ["gv-coffee-machine-coral", "gv-food-fruit-bowl"]);
    cornerThings(pen, corner, [["gv-wing-chair-mustard", 4.55, 8.1, 3], ["gv-kanban-wheels", 1.1, 7.3], ["gv-snake-plant-white", 0.45, 8.4]]);
  },
  front(pen, front) {
    beds(pen, front, ["gravel", "#a3a9c4"], 0.1, 2.2);
    alongGarden(pen, front, 0.65, ["gv-bush-hydrangea-blue", "gv-flowers-lavender", "gv-bush-hydrangea-white"], { scene: 2.7, sceneEast: 0.3 });
    alongGarden(pen, front, 2.1, ["gv-hedge-low-straight-deep"], { air: 0.05, scene: 3, sceneEast: 0.3 });
    besideWay(pen, front, [["gv-sculpture-rings-blue", 1.45, 1.75]]);
  },
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way, { look }) => laneGate(pen, way, look ? "star-petrol" : "star-navy", look ? "teal" : "navy"),
};
