import type { HouseDesign } from "../designTypes.js";
import { tableWithSeats } from "../scenes.js";
import { alongGarden, beds, besideWay, drawYard, gateway, type YardThings } from "./gardens.js";
import { cornerThings, eastWall } from "./houseParts.js";
import { aisleCarpet, alongWalls, type WallThings } from "./middles.js";
import { drawPortrait, dress, type Portrait } from "./portrait.js";

const SEAT = "gv-chair-task-coral", TREATS = ["gv-drink-coffee-navy", "gv-food-donuts", "gv-drink-iced-matcha", "gv-food-noodle-cup", "gv-snow-globe-teal"];
/** The sun and its orbits, painted on the floor around the table: their widths in metres. */
const ORBIT = "#7f8ecb", ORBITS_M = [4.6, 4.1, 4] as const;

/** The crew of an observatory. */
const PEOPLE: readonly Portrait[] = [
  // Looks at the stars.
  { desk: "gv-desk-dressed-4-white", at: 0.9, chair: SEAT, wall: [["gv-window-night-white", 1.2]], low: [["gv-bookshelf-low-white", 1.1, "gv-globe", "gv-lamp-table-moon-walnut"]], near: [["gv-telescope-white", 2.35, 0.75]] },
  // Flies the ship.
  { desk: "gv-desk-gaming-aqua", at: 1.1, chair: "gv-chair-gaming-coral", wall: [["gv-neon-planet-blue", 1.3]], low: [["gv-shelf-binders-low-white", 1.0, "gv-lava-lamp-ocean", "gv-robot-toy-teal"]], near: [["gv-computer-tower-teal", 2.55, 0.4]] },
  // Builds rockets.
  { desk: "gv-desk-dressed-2-white", at: 2.0, chair: SEAT, wall: [["gv-picture-rocket-white", 2.0]], tall: [["gv-model-rocket-coral", 0.62]], low: [["gv-bookshelf-low-white", 1.98, "gv-robot-toy-mustard", "gv-trophy-gold"]], near: [["gv-paper-basket-coral", 0.55, 1.42]], beside: [["gv-robot-helper-teal", 0.62, 0.5]] },
  // Tests moon dust.
  { desk: "gv-desk-dressed-1-white", aside: true, chair: SEAT, wall: [["gv-poster-planet-navy", 0.6], ["gv-neon-star-yellow", 2.1]], tall: [["gv-science-table-white", 1.95]], low: [["gv-kitchen-counter-white", 0.6, "gv-fish-bowl-blue"]], near: [["gv-rocks-small", 2.38, 1.6]], beside: [["gv-science-table-white", 1.95, 0.55, 2]] },
  // Keeps the clocks of the world.
  { desk: "gv-desk-coder-white", at: 0.9, chair: SEAT, wall: [["gv-clock-digital-ice", 0.9]], tall: [["gv-server-rack-coral", 2.35]], low: [["gv-shelf-binders-low-white", 1.1, "gv-hourglass-coral", "gv-globe"]], near: [["gv-router-white", 2.4, 1.5]], beside: [["gv-snake-plant-navy", 2.4, 0.4]] },
  // Dreams of the moon.
  { desk: "gv-desk-dressed-3-white", at: 2.0, chair: SEAT, wall: [["gv-tapestry-moon", 0.95], ["gv-lamp-wall-moon", 2.35]], low: [["gv-bookshelf-low-white", 1.95, "gv-crystal-ball-violet", "gv-cat-sitting-siamese"]], near: [["gv-cat-bed-navy", 0.6, 0.65], ["gv-rug-star-mustard", 1.95, 2.0]] },
];

const WALLS: WallThings = { pictures: ["gv-poster-planet-navy", "gv-neon-star-yellow"], north: ["gv-bookshelf-low-white", "gv-planter-long-snake-white", "gv-kitchen-counter-wide-white"],
  south: ["gv-bookshelf-low-white", "gv-planter-long-snake-white"], spare: [["gv-beanbag-navy", 0.9, 1.5], ["gv-snake-plant-white", 2.2, 1.4]] };
const YARD: YardThings = { ground: ["gravel", "#8f95b0"], west: [["gv-bush-hydrangea-blue", 0.7, 0.75], ["gv-rocks-small", 0.7, 2.2]], east: [["gv-bush-hydrangea-violet", 0.7, 0.75], ["gv-rocks-small", 0.75, 2.2]],
  boards: ["deck", "#c9cfe6"], deck: [["gv-telescope-white", 0.9, 1.1], ["gv-deck-chair-navy", 2.3, 1.1], ["gv-deck-chair-coral", 3.5, 1.1]] };

/** Deep blue with stars on the walls, a telescope and planets. */
export const OBSERVATORY: HouseDesign = {
  id: "observatory", name: { en: "Observatory", th: "หอดูดาว" },
  looks: [
    { form: "step", colour: "#3a4fa0", carpet: "#303d80", shell: { floor: ["carpet", "#6272ae"], wall: ["dots", "#2c3c80"], outside: ["siding", "#3d52a0"] } },
    { form: "row", colour: "#93405a", carpet: "#5a2338", shell: { floor: ["carpet", "#a0626e"], wall: ["dots", "#7a2f45"], outside: ["siding", "#93405a"] } },
  ],
  place: (pen, place) => drawPortrait(pen, place, PEOPLE, TREATS),
  middle(pen, middle) { aisleCarpet(pen, middle, "#7887c8", "#bcc6ee"); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, { style: { carpet } }) {
    const { deep } = corner, x = 2.7, z = deep ? 4.4 : 3.2;
    // The big telescope at its window.
    pen.rug(["deck", "#c9cfe6"], 1.35, 1.15, 2.4, 2.1, { shape: "round" }); pen.hang("gv-window-night-white", 1.35); pen.put("gv-telescope-coral", 1.35, 1.1);
    pen.hang("gv-board-white-silver", 3.85); dress(pen, pen.against("north", "gv-kitchen-counter-wide-white", 4.1), ["gv-globe", "gv-coffee-capsules-coral"]);
    for (const width of ORBITS_M) pen.rug(["plush", width === ORBITS_M[1] ? ORBIT : carpet], x, z, width, width * 0.75, { shape: "round" });
    tableWithSeats(pen, "gv-table-meeting-round-dressed-white", x, z, ["gv-chair-visitor-coral"], [1, 1, 1, 1]);
    eastWall(pen, corner, [["gv-neon-planet-blue", 2.8], ["gv-poster-planet-plum", 4.6]]);
    if (!deep) return;
    eastWall(pen, corner, [["gv-tapestry-moon", 6.6]]);
    // A small solar system: the lamp is the sun.
    pen.rug(["plush", carpet], 4.3, 6.4, 1.8, 2, { shape: "round" });
    cornerThings(pen, corner, [["gv-lamp-paper-mustard", 4.35, 6.3], ["gv-exercise-ball-coral", 4.4, 5.3], ["gv-exercise-ball-teal", 3.95, 7.4], ["gv-sofa-loveseat-coral", 0.6, 7, 1]]);
  },
  front(pen, front) {
    const scene = 2.4;
    beds(pen, front, ["gravel", "#8f95b0"], 0.1, 2.2);
    alongGarden(pen, front, 0.7, ["gv-bush-hydrangea-blue", "gv-rocks-small", "gv-bush-hydrangea-violet", "gv-path-light-teal", "gv-rocks-big", "gv-flowers-lavender"], { scene, sceneEast: 1.9 });
    if (front.west[1] - front.west[0] > scene) pen.rug(["deck", "#c9cfe6"], front.west[1] - 1.15, 1.2, 1.9, 1.8, { shape: "round" });
    besideWay(pen, front, [["gv-model-rocket-teal", 1.15, 1.2]], [["gv-air-balloon-navy", 1, 1.75]]);
  },
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way) => gateway(pen, way, { gate: "gv-arch-stone-white", mat: "gv-doormat-plain-navy", light: "gv-path-light-teal" }),
};
