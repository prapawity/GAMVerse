import type { HouseDesign } from "../designTypes.js";
import { aisleScene, people, type AisleScene } from "./aisleScenes.js";
import { alongGarden, beds, besideWay, drawYard, type YardThings } from "./gardens.js";
import { coffeeCounter, cornerThings, eastWall } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { dress, type Portrait } from "./portrait.js";
import { COFFEE, inColours, laneGate, teamTable, type Swaps } from "./setOneParts.js";

const SEAT = "gv-chair-office-rose", TREATS = ["gv-drink-coffee-rose", "gv-small-pilea-white", "gv-drink-mug-mustard", "gv-notebook-rose"];

/** A music publisher: who sits at the north wall. */
const NORTH: readonly Portrait[] = [
  // Plans the concerts.
  { desk: "gv-desk-dressed-2-honey", at: 0.95, chair: SEAT, wall: [["gv-board-cork-honey", 1.0]], tall: [["gv-bookshelf-narrow-1-honey", 2.4]] },
  // Plays the guitar.
  { desk: "gv-desk-dressed-1-honey", at: 2.05, chair: SEAT, wall: [["gv-poster-vinyl-teal", 2.05], ["gv-wall-guitar-honey", 0.65]], tall: [["gv-side-table-honey", 0.65, "gv-gramophone-teal"]] },
  // Collects records.
  { desk: "gv-desk-dressed-3-honey", aside: true, chair: SEAT, wall: [["gv-photo-wall-honey", 1.6]], tall: [["gv-record-cabinet-honey", 1.95]] },
  // Writes the contracts.
  { desk: "gv-desk-ledger-honey", at: 0.95, chair: SEAT, wall: [["gv-calendar-mustard", 0.95]], tall: [["gv-filing-cabinet-4-mustard", 2.42]] },
  // Listens to each recording first.
  { desk: "gv-desk-coder-honey", at: 1.9, chair: SEAT, wall: [["gv-acoustic-hexagons-mustard", 1.6]], near: [["gv-speaker-tower-teal", 0.6, 0.5]] },
  // Writes songs.
  { desk: "gv-desk-writing-honey", at: 0.95, chair: SEAT, onDesk: [["gv-laptop-open-silver", 0, 0]], wall: [["gv-lamp-wall-globes-gold", 0.95]], tall: [["gv-gramophone-cabinet-oak", 2.35]] },
  // Draws the covers.
  { desk: "gv-desk-artist-honey", at: 2.05, chair: SEAT, wall: [["gv-picture-retro-sun-white", 2.05]], tall: [["gv-shelf-ladder-honey", 0.65]] },
  // Talks to the radio.
  { desk: "gv-desk-dressed-4-honey", at: 0.95, chair: SEAT, wall: [["gv-window-round-white", 0.95]], near: [["gv-monstera-white", 2.3, 0.75]] },
];
/** Who sits at the south wall and looks at us. */
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-1-honey", at: 0.95, chair: SEAT, low: [["gv-bookshelf-low-honey", 1.05, "gv-radio-mustard", "gv-photo-frame-hills-honey"]], near: [["gv-guitar-acoustic-walnut", 2.4, 0.55]] },
  { desk: "gv-desk-dressed-4-honey", at: 2.05, chair: SEAT, low: [["gv-planter-long-mixed-honey", 1.98]], near: [["gv-lamp-floor-cream", 0.6, 0.55]] },
  // Plays with headphones on.
  { desk: "gv-desk-coder-honey", at: 0.95, chair: SEAT, low: [["gv-shelf-binders-low-honey", 1.0, "gv-headphones-stand-mustard"]], near: [["gv-fiddle-leaf-fig-white", 2.4, 0.65]] },
  { desk: "gv-desk-dressed-2-honey", at: 2.05, chair: SEAT, low: [["gv-record-crate-honey", 1.35], ["gv-record-crate-honey", 2.3]], near: [["gv-guitar-amp-black", 0.6, 0.75]] },
  { desk: "gv-desk-ledger-honey", at: 0.95, chair: SEAT, low: [["gv-planter-long-snake-honey", 1.03]], near: [["gv-cat-sitting-tuxedo", 2.35, 1.1]] },
  { desk: "gv-desk-dressed-3-honey", at: 2.05, chair: SEAT, low: [["gv-shelf-binders-low-honey", 1.98, "gv-camera-teal"]], near: [["gv-rubber-plant-white", 0.6, 0.65]] },
  { desk: "gv-desk-bureau-honey", at: 0.95, chair: SEAT, onDesk: [["gv-laptop-open-silver", 0, 0.15]], low: [["gv-chest-of-drawers-honey", 0.95, "gv-gramophone-coral"]], near: [["gv-lamp-tripod-cream", 2.4, 0.6]] },
  { desk: "gv-desk-artist-honey", at: 2.05, chair: SEAT, low: [["gv-bookshelf-low-honey", 1.98, "gv-book-stack-warm", "gv-trophy-gold"]], near: [["gv-guitar-electric-teal", 0.6, 0.5]] },
];
/** The second house is the one of the band. */
const BAND: Swaps = { rose: "cream", mustard: "coral", teal: "navy", "gv-gramophone-teal": "gv-gramophone-plum" };
const PLACES = [people(NORTH, SOUTH, TREATS), people(inColours(NORTH, BAND), inColours(SOUTH, BAND), TREATS)] as const;

const WALLS: WallThings = { pictures: ["gv-poster-vinyl-teal", "gv-acoustic-hexagons-mustard"], north: ["gv-shelf-binders-low-honey", "gv-planter-long-mixed-honey", "gv-bookshelf-low-honey"],
  south: ["gv-planter-long-lavender-honey", "gv-bookshelf-low-honey", "gv-planter-long-mixed-honey"], spare: [["gv-table-stand-up-dressed-honey", 1.5, 1.1], ["gv-fiddle-leaf-fig-white", 0.6, 2.0]] };
/** A place to play a new song to a colleague. */
const LISTEN: AisleScene["group"] = [["gv-pouf-knitted-mustard", -1.0, 0.8], ["gv-guitar-amp-cream", 0, 0.75], ["gv-pouf-knitted-mustard", 1.0, 0.8]];
const MIDDLES: readonly AisleScene[] = [{ runner: "gv-runner-keys-berry", picture: "gv-floor-record-berry", group: LISTEN }, { runner: "gv-runner-keys-green", picture: "gv-floor-record-green", group: LISTEN }];
const YARD: YardThings = { ground: ["cobbles", "#b7a3b0"], west: [["gv-bush-flowers-pink", 0.7, 0.65], ["gv-bench-park-white", 0.5, 2.1, 1]], east: [["gv-bush-flowers-pink", 0.7, 0.65], ["gv-planter-square-topiary-white", 0.65, 2.2]],
  boards: ["deck", "#c98b48"], deck: [["gv-picnic-table-white", 1.4, 1.1], ["gv-planter-long-lavender-honey", 3.9, 0.5]] };

/** A purple carpet, berry-red walls and a grand piano: the office of people who publish music. */
export const MUSIC_HOUSE: HouseDesign = {
  id: "music", name: { en: "Music house", th: "บ้านดนตรี" },
  looks: [
    { form: "step", colour: "#b03a63", carpet: "#8f2f58", shell: { floor: ["carpet", "#54397f"], wall: ["dots", "#b03860"], outside: ["siding", "#a83a60"] } },
    { form: "middle", colour: "#c08a2a", carpet: "#b5522f", shell: { floor: ["carpet", "#284d41"], wall: ["dots", "#c98f2c"], outside: ["siding", "#c8922f"] } },
  ],
  place: (pen, place, house) => PLACES[house.look]!(pen, place, house),
  middle(pen, middle, { look }) { aisleScene(pen, middle, MIDDLES[look]!); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, { people: count, look, style: { carpet } }) {
    const { deep } = corner;
    // The grand piano on its podium, or the drums of the band. A small corner has space for an upright piano.
    if (!deep) pen.against("north", look ? "gv-stage-keyboard-coral" : "gv-piano-upright-black", 1.4);
    else { pen.put("gv-stage-floor-honey", 1.35, 1.25); pen.put(look ? "gv-drum-kit-coral" : "gv-piano-grand-black", 1.4, 1.2); }
    pen.hang("gv-wall-tv-chart", 3.98); dress(pen, pen.against("north", "gv-shelf-binders-low-honey", 3.98), deep ? ["gv-gramophone-mustard"] : COFFEE);
    teamTable(pen, corner, count, { wood: "honey", chairs: [look ? "gv-chair-visitor-cream" : "gv-chair-visitor-mustard"], carpet: ["plush", carpet], z: 4.8, things: [["gv-sheet-score", 0, 0], ["gv-laptop-open-silver", 1.0, 0.25], ["gv-headphones-stand-coral", -1.0, -0.3], ["gv-drink-coffee-rose", -1.0, 0.3]] });
    eastWall(pen, corner, [["gv-poster-vinyl-coral", 2.9], ["gv-wall-guitar-cherry", 4.6]]);
    if (!deep) return;
    coffeeCounter(pen, corner, "gv-kitchen-counter-wide-white", 4.1, 7.2, ["gv-coffee-machine-coral", "gv-food-fruit-bowl"]);
    cornerThings(pen, corner, [["gv-sofa-loveseat-mustard", 0.95, 7.0], ["gv-snake-plant-white", 4.85, 8.4]]);
  },
  front(pen, front) {
    const scene = 2.8;
    beds(pen, front, ["soil"], 0.1, 2.2);
    alongGarden(pen, front, 0.65, ["gv-bush-flowers-pink", "gv-flowers-lavender", "gv-bush-flowers-white", "gv-flowers-roses-pink"], { scene: 2.6, sceneEast: 0.3 });
    alongGarden(pen, front, 1.95, ["gv-flowers-roses-red", "gv-hedge-low-straight-deep"], { scene, sceneEast: 0.3 });
    besideWay(pen, front, [["gv-sculpture-notes-brass", 1.45, 1.75]]);
  },
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way, { look }) => laneGate(pen, way, look ? "piano-green" : "piano-berry", look ? "moss" : "plum"),
};
