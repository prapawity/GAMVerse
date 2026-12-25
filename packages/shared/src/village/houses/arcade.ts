import type { HouseDesign } from "../designTypes.js";
import { lay, tableWithSeats } from "../scenes.js";
import { aisleScene, people, tableSeats, type AisleScene } from "./aisleScenes.js";
import { drawYard, frontGarden, gateway, type FrontGarden, type YardThings } from "./gardens.js";
import { cornerThings, southCorners } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { dress, type Portrait } from "./portrait.js";

const TREATS = ["gv-drink-can-teal", "gv-drink-coffee-coral", "gv-food-snack-bowl", "gv-drink-coffee-mustard"];

const NORTH: readonly Portrait[] = [
  // Programs; two screens are not enough.
  { desk: "gv-desk-coder-white", at: 0.95, chair: "gv-chair-mesh-teal", wall: [["gv-neon-bolt-yellow", 2.4]], tall: [["gv-filing-cabinet-2-teal", 2.42, "gv-robot-toy-coral"]] },
  // Draws the heroes.
  { desk: "gv-desk-artist-white", at: 2.05, chair: "gv-chair-task-rose", wall: [["gv-picture-retro-sun-white", 0.6], ["gv-picture-mountains-white", 2.05]], near: [["gv-easel-sunset", 0.6, 1.25]] },
  // Writes the music.
  { desk: "gv-desk-dressed-2-birch", at: 0.95, chair: "gv-chair-mesh-coral", wall: [["gv-neon-music-blue", 1.0]], tall: [["gv-speaker-tower-teal", 2.4]] },
  // Plans who does what until Friday.
  { desk: "gv-desk-dressed-4-white", at: 2.05, chair: "gv-chair-task-mustard", wall: [["gv-board-cork-white", 1.7]], tall: [["gv-snake-plant-white", 0.45]] },
  // Tests everything twice.
  { desk: "gv-desk-dressed-3-birch", at: 0.95, chair: "gv-chair-task-cream", wall: [["gv-clock-digital-mint", 1.0]], tall: [["gv-side-table-white", 2.35, "gv-trophy-gold"]] },
  // Draws the levels on real paper first.
  { desk: "gv-desk-drawing-white", at: 2.05, chair: "gv-stool-drafting-coral", wall: [["gv-picture-blueprint-white", 2.05]], tall: [["gv-filing-cabinet-4-cream", 0.6]] },
  // Keeps the servers awake.
  { desk: "gv-desk-coder-birch", at: 0.95, chair: "gv-chair-task-mustard", wall: [["gv-neon-cloud-blue", 1.0]], tall: [["gv-server-rack-teal", 2.35]] },
  // Answers the players.
  { desk: "gv-desk-dressed-1-white", at: 2.05, chair: "gv-chair-task-rose", wall: [["gv-photo-wall-white", 1.5]], near: [["gv-monstera-white", 0.68, 0.75]] },
];
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-3-white", at: 0.95, chair: "gv-chair-task-mustard", low: [["gv-shelf-binders-low-white", 0.98, "gv-headphones-stand-coral", "gv-trophy-gold"]], near: [["gv-snake-plant-white", 2.4, 0.6]] },
  { desk: "gv-desk-dressed-4-birch", at: 2.05, chair: "gv-chair-task-rose", low: [["gv-planter-long-mixed-white", 1.98]], near: [["gv-guitar-electric-coral", 0.55, 0.55]] },
  { desk: "gv-desk-coder-white", at: 0.95, chair: "gv-chair-mesh-teal", low: [["gv-bookshelf-low-white", 1.02, "gv-robot-toy-teal"]], near: [["gv-lamp-floor-rose", 2.35, 0.5]] },
  { desk: "gv-desk-dressed-1-birch", at: 2.05, chair: "gv-chair-task-hoodie-cream", low: [["gv-archive-boxes-white", 1.95]], near: [["gv-dog-sleeping-shiba", 0.64, 0.75]] },
  { desk: "gv-desk-artist-birch", at: 0.95, chair: "gv-chair-task-coral", low: [["gv-planter-long-snake-white", 1.02]], near: [["gv-rubber-plant-white", 2.4, 0.7]] },
  { desk: "gv-desk-dressed-2-white", at: 2.05, chair: "gv-chair-mesh-coral", low: [["gv-shelf-binders-low-birch", 1.98, "gv-boombox-mustard"]], near: [["gv-lamp-floor-teal", 0.6, 0.5]] },
  { desk: "gv-desk-ledger-white", at: 0.95, chair: "gv-chair-task-cream", low: [["gv-bookshelf-low-birch", 1.02, "gv-block-tower"]], near: [["gv-fern-white", 2.35, 0.8]] },
  { desk: "gv-desk-coder-birch", at: 2.05, chair: "gv-chair-task-mustard", low: [["gv-planter-long-mixed-white", 1.98]], near: [["gv-monstera-white", 0.68, 0.8]] },
];

const SCENES: FrontGarden["scenes"] = [
  [["gv-planter-long-lavender-white", 1.35, 0.4], ["gv-bench-park-teal", 1.35, 1.5]],
  [["gv-bicycle-mustard", 1.35, 0.75], ["gv-planter-long-mixed-white", 1.35, 1.9]],
  [["gv-bush-hydrangea-violet", 0.8, 0.8], ["gv-flowers-daisies-violet", 1.6, 1.85]],
  [["gv-scooter-coral", 1.25, 0.8], ["gv-planter-long-snake-white", 1.35, 1.9]],
];
/** Violet flowers and a table for the break; the second look has a net to play over. */
const FRONT: FrontGarden = {
  ground: ["paving", "#8f88b8"],
  landmark: { width: 3.2, draw(pen, x) { pen.put("gv-picnic-table-white", x + 1.6, 0.8); pen.put("gv-planter-long-lavender-white", x + 1.6, 1.95); } },
  beside: [["gv-bush-hydrangea-violet", 0.75, 0.75], ["gv-flowers-daisies-violet", 0.8, 1.85]], scenes: SCENES,
};
const FRONT_PLAY: FrontGarden = { ...FRONT, landmark: { width: 3.4, draw(pen, x) { pen.put("gv-ping-pong-teal", x + 1.7, 1.2); } } };
const WALLS: WallThings = { pictures: ["gv-neon-star-yellow", "gv-board-cork-white", "gv-neon-planet-blue"], north: ["gv-bookshelf-low-white", "gv-planter-long-snake-white", "gv-shelf-binders-low-white"],
  south: ["gv-planter-long-snake-white", "gv-bookshelf-low-white", "gv-planter-long-mixed-white"], spare: [["gv-beanbag-coral", 0.9, 1.5], ["gv-beanbag-teal", 2.2, 1.5]] };
const MIDDLE: AisleScene = { runner: "gv-runner-light-aqua", picture: "gv-rug-star-mustard", group: [["gv-beanbag-coral", -1.45, 0.8], ["gv-coffee-table-plain-white", 0, 0.8], ["gv-beanbag-mustard", 1.45, 0.8]] };
const YARD: YardThings = { ground: ["paving", "#8f88b8"], west: [["gv-flowers-daisies-violet", 0.7, 0.75], ["gv-planter-square-grass-white", 0.75, 2.2]], east: [["gv-flowers-daisies-violet", 0.7, 0.75], ["gv-planter-square-grass-white", 0.75, 2.2]],
  deck: [["gv-bench-park-teal", 1.2, 0.6], ["gv-planter-long-lavender-white", 3.5, 0.5]] };

/** A studio that makes games: white desks on deep indigo, and a wall of light that shows the newest level. Only its second look plays. */
export const ARCADE_HOUSE: HouseDesign = {
  id: "arcade", name: { en: "Game studio", th: "สตูดิโอเกม" },
  looks: [
    { form: "islands", colour: "#6a55c4", carpet: "#8a3f86", shell: { floor: ["carpet", "#38376a"], wall: ["plaster", "#5a4fae"], outside: ["siding", "#7361c8"] } },
    { form: "court", colour: "#23898f", carpet: "#1f7480", shell: { floor: ["carpet", "#58295c"], wall: ["plaster", "#23808a"], outside: ["siding", "#2b8f97"] } },
  ],
  place: people(NORTH, SOUTH, TREATS),
  middle(pen, middle, { look }) { aisleScene(pen, middle, look ? { ...MIDDLE, runner: "gv-runner-light-violet" } : MIDDLE); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, { people: count, look, style: { carpet } }) {
    const { deep } = corner, x = pen.width / 2, z = deep ? 3.8 : 3.35;
    if (look) { pen.against("north", "gv-giant-controller-white", 1.45); pen.put("gv-arcade-space-teal", 3.35, 0.6); pen.put("gv-arcade-cat-rose", 4.45, 0.6); }
    else { pen.against("north", "gv-light-wall-valley", 1.45); pen.hang("gv-board-white-silver", 3.98); pen.against("north", "gv-shelf-binders-low-white", 3.98); }
    pen.rug(["plush", carpet], x, z, 4.4, 3.3);
    lay(pen, tableWithSeats(pen, "gv-table-meeting-6-white", x, z, ["gv-chair-visitor-mustard", "gv-chair-visitor-coral", "gv-chair-visitor-cream"], tableSeats(count, deep)), [["gv-sheet-storyboard", -0.1, 0.05], ["gv-laptop-open-silver", 1.05, 0.2], ["gv-drink-can-tomato", 1.0, -0.4], ["gv-robot-toy-teal", -1.1, -0.3]]);
    if (!deep) { southCorners(pen, corner, () => { dress(pen, pen.put("gv-kitchen-counter-white", 4.65, 5.28), ["gv-coffee-machine-teal"]); }); return; }
    dress(pen, pen.put("gv-kitchen-counter-wide-white", 4.1, 6.5), ["gv-coffee-machine-teal", "gv-food-fruit-bowl"]);
    cornerThings(pen, corner, [["gv-armchair-teal", 4.55, 7.9, 3], ["gv-kanban-wheels", 1.15, 6.6], ["gv-monstera-white", 0.7, 7.75]]);
  },
  front: (pen, front, { look }) => frontGarden(pen, front, look ? FRONT_PLAY : FRONT),
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way, { look }) => gateway(pen, way, { gate: look ? "gv-gate-play-plum" : "gv-gate-play-teal", mat: "gv-doormat-plain-plum", light: "gv-path-light-teal" }),
};
