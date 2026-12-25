import type { HouseDesign } from "../designTypes.js";
import { aisleScene, people, type AisleScene } from "./aisleScenes.js";
import { alongGarden, beds, besideWay, drawYard, type YardThings } from "./gardens.js";
import { coffeeCounter, cornerThings, eastWall } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { dress, type Portrait } from "./portrait.js";
import { COFFEE, inColours, laneGate, teamTable, type Swaps } from "./setOneParts.js";

const SEAT = "gv-chair-office-mustard", STOOL = "gv-stool-drafting-mustard", TREATS = ["gv-drink-coffee-mustard", "gv-small-snake-plant-white", "gv-drink-mug-teal", "gv-notebook-coral"];

/** Architects and engineers: who sits at the north wall. */
const NORTH: readonly Portrait[] = [
  // Draws houses.
  { desk: "gv-desk-drawing-oak", at: 0.95, chair: STOOL, wall: [["gv-picture-blueprint-white", 0.95]], tall: [["gv-filing-cabinet-4-teal", 2.4]] },
  // Keeps the servers running.
  { desk: "gv-desk-coder-oak", at: 2.0, chair: SEAT, wall: [["gv-clock-digital-amber", 2.05]], tall: [["gv-server-rack-teal", 0.63]] },
  // Works with wood.
  { desk: "gv-desk-dressed-1-oak", aside: true, chair: SEAT, tall: [["gv-workbench-oak", 1.75]] },
  // Knows where each file is.
  { desk: "gv-desk-ledger-oak", at: 0.95, chair: SEAT, wall: [["gv-calendar-teal", 0.95]], tall: [["gv-bookshelf-narrow-1-oak", 2.4]] },
  // Skates to the office.
  { desk: "gv-desk-dressed-2-oak", at: 2.05, chair: SEAT, wall: [["gv-board-cork-oak", 1.98]], tall: [["gv-rolling-drawers-teal", 0.55]], near: [["gv-rubber-plant-white", 0.6, 1.35]] },
  // Builds prototypes.
  { desk: "gv-desk-standing-dressed-oak", at: 1.0, chair: STOOL, wall: [["gv-picture-abstract-white", 1.0]], tall: [["gv-printer-small-white", 2.42]] },
  // Rides a racing bicycle.
  { desk: "gv-desk-dressed-4-oak", at: 1.95, chair: SEAT, wall: [["gv-wall-bicycle-coral", 1.75]], tall: [["gv-side-table-oak", 0.5, "gv-trophy-gold"]] },
  // Studies at night.
  { desk: "gv-desk-writing-oak", at: 0.95, chair: SEAT, onDesk: [["gv-laptop-open-silver", 0, 0]], wall: [["gv-wall-shelf-books-oak", 0.95]], tall: [["gv-shelf-ladder-oak", 2.35]] },
];
/** Who sits at the south wall and looks at us. */
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-4-oak", at: 0.95, chair: SEAT, low: [["gv-shelf-binders-low-oak", 1.0, "gv-robot-toy-teal"]], near: [["gv-lamp-tripod-cream", 2.4, 0.6]] },
  { desk: "gv-desk-drawing-oak", at: 2.0, chair: STOOL, low: [["gv-chest-of-drawers-oak", 2.05, "gv-book-stack-cool", "gv-small-monstera-white"]], near: [["gv-rubber-plant-white", 0.6, 0.65]] },
  { desk: "gv-desk-coder-oak", at: 0.95, chair: SEAT, low: [["gv-bookshelf-low-oak", 1.05, "gv-headphones-stand-coral", "gv-trophy-gold"]], near: [["gv-dog-sitting-shiba", 2.35, 1.1]] },
  { desk: "gv-desk-dressed-1-oak", at: 2.05, chair: SEAT, low: [["gv-archive-boxes-white", 2.1]], near: [["gv-snake-plant-white", 0.7, 0.6]] },
  { desk: "gv-desk-dressed-2-oak", at: 0.95, chair: SEAT, low: [["gv-planter-long-snake-oak", 1.03]], near: [["gv-skate-deck-wave-teal", 2.4, 0.4]] },
  { desk: "gv-desk-artist-oak", at: 2.05, chair: SEAT, low: [["gv-shelf-binders-low-oak", 1.98, "gv-camera-coral"]], near: [["gv-lamp-floor-teal", 0.6, 0.55]] },
  { desk: "gv-desk-ledger-oak", at: 0.95, chair: SEAT, low: [["gv-rolling-drawers-teal", 0.6], ["gv-rolling-drawers-coral", 1.45]], near: [["gv-monstera-white", 2.3, 0.7]] },
  { desk: "gv-desk-dressed-3-oak", at: 2.05, chair: SEAT, low: [["gv-planter-long-mixed-oak", 1.98]], near: [["gv-guitar-acoustic-walnut", 0.6, 0.5]] },
];
/** The first house has a light floor, so desks and chairs are dark; in the second one it is the other way round. */
const DARK: Swaps = { oak: "walnut", mustard: "navy", "gv-desk-drawing-oak": "gv-desk-drawing-dark" };
const LIGHT: Swaps = { oak: "birch", "gv-workbench-oak": "gv-workbench-oak" };
const PLACES = [people(inColours(NORTH, DARK), inColours(SOUTH, DARK), TREATS), people(inColours(NORTH, LIGHT), inColours(SOUTH, LIGHT), TREATS)] as const;

const WALLS: WallThings = { pictures: ["gv-picture-blueprint-white", "gv-board-cork-white", "gv-clock-world-white"], north: ["gv-shelf-binders-low-walnut", "gv-chest-of-drawers-walnut", "gv-bookshelf-low-walnut"],
  south: ["gv-planter-long-snake-walnut", "gv-shelf-binders-low-walnut", "gv-planter-long-mixed-walnut"], spare: [["gv-table-stand-up-dressed-walnut", 1.5, 1.1], ["gv-rubber-plant-white", 0.6, 2.0]] };
/** Tools on wheels, and a table to look at a plan together. */
const TALK: AisleScene["group"] = [["gv-rolling-drawers-coral", -1.0, 0.75], ["gv-table-stand-up-dressed-walnut", 0, 0.8], ["gv-rolling-drawers-teal", 1.0, 0.75]];
const MIDDLES: readonly AisleScene[] = [{ runner: { band: "#4a4f5c", line: "#d6a93a" }, picture: "gv-floor-gear-gold", group: TALK }, { runner: { band: "#343946", line: "#d6a93a" }, picture: "gv-floor-gear-orange", group: TALK }];
const YARD: YardThings = { ground: ["cobbles", "#8a8f98"], west: [["gv-planter-square-topiary-white", 0.55, 0.6], ["gv-bench-park-walnut", 0.5, 2.0, 1]], east: [["gv-planter-square-topiary-white", 0.55, 0.6], ["gv-bush-round-deep", 0.7, 2.2]],
  deck: [["gv-picnic-table-walnut", 1.4, 1.1], ["gv-planter-long-snake-walnut", 3.8, 0.5]] };

/** Red brick, a light floor and a model of the next building: the office of people who build things. */
export const BRICK_LOFT: HouseDesign = {
  id: "brick-loft", name: { en: "Brick loft", th: "ลอฟต์อิฐแดง" },
  looks: [
    { form: "islands", colour: "#b0503a", carpet: "#27628c", shell: { floor: ["concrete", "#d3ccc0"], wall: ["brick", "#ad4a38"], outside: ["brick", "#9f4636"] } },
    { form: "middle", colour: "#3f6b4f", carpet: "#c2592a", shell: { floor: ["concrete", "#454b5b"], wall: ["brick", "#46704f"], outside: ["brick", "#3f6549"] } },
  ],
  place: (pen, place, house) => PLACES[house.look]!(pen, place, house),
  middle(pen, middle, { look }) { aisleScene(pen, middle, MIDDLES[look]!); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, { people: count, look, style: { carpet } }) {
    const { deep } = corner, wood = look ? "birch" : "walnut";
    // The model of the building they plan; in the second house a tuk-tuk that gets an electric motor.
    if (look) { pen.hang("gv-wall-bulbs-warm", 1.6); pen.put("gv-tuk-tuk-coral", 1.5, 0.8); } else pen.against("north", "gv-model-bench", 1.45);
    pen.hang("gv-wall-tv-chart", 3.98); dress(pen, pen.against("north", `gv-shelf-binders-low-${wood}`, 3.98), deep ? ["gv-robot-toy-coral"] : COFFEE);
    teamTable(pen, corner, count, { wood, chairs: [look ? "gv-chair-visitor-mustard" : "gv-chair-visitor-navy"], carpet: ["carpet", carpet], z: 4.1, things: [["gv-sheet-house-plan", 0, 0], ["gv-laptop-open-silver", -1.0, 0.25], ["gv-drink-coffee-mustard", 1.0, -0.35], ["gv-pen-cup-coral", 1.1, 0.3]] });
    eastWall(pen, corner, [["gv-picture-blueprint-white", 2.6], ["gv-wall-bicycle-teal", 4.4]]);
    if (!deep) return;
    coffeeCounter(pen, corner, "gv-kitchen-counter-wide-white", 4.1, 6.7, ["gv-coffee-machine-coral", "gv-food-fruit-bowl"]);
    cornerThings(pen, corner, [["gv-copier-teal", 0.98, 7.2], ["gv-rubber-plant-white", 4.65, 8.2], ["gv-umbrella-stand-navy", 0.5, 8.3]]);
  },
  front(pen, front) {
    beds(pen, front, ["cobbles", "#8a8f98"], 0.1, 2.2);
    alongGarden(pen, front, 0.65, ["gv-planter-long-mixed-walnut", "gv-bicycle-teal", "gv-planter-long-lavender-walnut", "gv-planter-long-snake-walnut", "gv-bicycle-mustard"], { air: 0.5, scene: 0.3, sceneEast: 0.3 });
    alongGarden(pen, front, 1.9, ["gv-bush-round-deep", "gv-bush-round-spring"], { air: 1.2, scene: 3, sceneEast: 1.4 });
    besideWay(pen, front, [["gv-sculpture-gears-copper", 1.6, 1.75]], [["gv-mailbox-coral", 0.65, 1.75]]);
  },
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way, { look }) => laneGate(pen, way, look ? "steel-orange" : "steel-gold", look ? "coral" : "navy"),
};
