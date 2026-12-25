import type { HouseDesign } from "../designTypes.js";
import { tableWithSeats } from "../scenes.js";
import { aisleCarpet, alongGarden, beds, drawPortrait, dress, eastWall, hasTwoRows, scatter, type Portrait } from "./portrait.js";

const SEAT = "gv-chair-task-coral", TREATS = ["gv-drink-coffee-navy", "gv-food-donuts", "gv-drink-iced-matcha", "gv-food-noodle-cup", "gv-snow-globe-teal"], NIGHT = "#303d80", FLOOR = "#6272ae";
/** The sun and its orbits, painted on the floor around the table: colour and width in metres. */
const ORBITS = [[NIGHT, 4.6], ["#7f8ecb", 4.1], [NIGHT, 4]] as const;

/** The crew of an observatory. */
const PEOPLE: readonly Portrait[] = [
  // Looks at the stars.
  { desk: "gv-desk-dressed-4-white", at: 0.9, chair: SEAT, wall: [["gv-window-night-white", 1.2]], low: [["gv-bookshelf-low-white", 1.1, "gv-globe", "gv-lamp-table-moon-walnut"]], near: [["gv-telescope-white", 2.35, 0.75]] },
  // Flies the ship.
  { desk: "gv-desk-gaming-aqua", at: 1.1, chair: "gv-chair-gaming-coral", wall: [["gv-neon-planet-blue", 1.3]], low: [["gv-shelf-binders-low-white", 1.0, "gv-lava-lamp-ocean", "gv-robot-toy-teal"]], near: [["gv-computer-tower-teal", 2.55, 0.4], ["gv-exercise-ball-mustard", 2.55, 1.25]] },
  // Builds rockets.
  { desk: "gv-desk-dressed-2-white", at: 2.0, chair: SEAT, wall: [["gv-picture-rocket-white", 2.0]], tall: [["gv-model-rocket-coral", 0.62]], low: [["gv-bookshelf-low-white", 1.98, "gv-robot-toy-mustard", "gv-trophy-gold"]], near: [["gv-paper-basket-coral", 0.55, 1.42]], beside: [["gv-robot-helper-teal", 0.62, 0.5]] },
  // Tests moon dust.
  { desk: "gv-desk-dressed-1-white", aside: true, chair: SEAT, wall: [["gv-poster-planet-navy", 0.6], ["gv-neon-star-yellow", 2.1]], tall: [["gv-science-table-white", 1.95]], low: [["gv-kitchen-counter-white", 0.6, "gv-fish-bowl-blue"], ["gv-exercise-ball-rose", 1.6]], near: [["gv-rocks-small", 2.38, 1.6]], beside: [["gv-science-table-white", 1.95, 0.55, 2]] },
  // Keeps the clocks of the world.
  { desk: "gv-desk-coder-white", at: 0.9, chair: SEAT, wall: [["gv-clock-digital-ice", 0.9]], tall: [["gv-server-rack-coral", 2.35]], low: [["gv-shelf-binders-low-white", 1.1, "gv-hourglass-coral", "gv-globe"]], near: [["gv-router-white", 2.4, 1.5]], beside: [["gv-snake-plant-navy", 2.4, 0.4]] },
  // Dreams of the moon.
  { desk: "gv-desk-dressed-3-white", at: 2.0, chair: SEAT, wall: [["gv-tapestry-moon", 0.95], ["gv-lamp-wall-moon", 2.35]], low: [["gv-bookshelf-low-white", 1.95, "gv-crystal-ball-violet", "gv-cat-sitting-siamese"]], near: [["gv-cat-bed-navy", 0.6, 0.65], ["gv-rug-star-mustard", 1.95, 2.0]] },
];

/** Deep blue with stars on the walls, a telescope and planets. */
export const OBSERVATORY: HouseDesign = {
  id: "observatory", name: { en: "Observatory", th: "หอดูดาว" }, colour: "#3a4fa0",
  look: { floor: ["carpet", FLOOR], wall: ["dots", "#2c3c80"], outside: ["siding", "#3d52a0"] },
  nook: (pen, place) => drawPortrait(pen, place, PEOPLE, TREATS),
  corner(pen, people) {
    const deep = hasTwoRows(pen), x = 2.7, z = deep ? 4.4 : 3.2;
    aisleCarpet(pen, people, "#7887c8", "#bcc6ee");
    // The big telescope at its window.
    pen.rug(["deck", "#c9cfe6"], 1.35, 1.15, 2.4, 2.1, { shape: "round" }); pen.hang("gv-window-night-white", 1.35); pen.put("gv-telescope-coral", 1.35, 1.1);
    pen.hang("gv-board-white-silver", 3.85); dress(pen, pen.against("north", "gv-kitchen-counter-wide-white", 4.1), ["gv-globe", "gv-coffee-capsules-coral"]);
    for (const [colour, width] of ORBITS) pen.rug(["plush", colour], x, z, width, width * 0.75, { shape: "round" });
    tableWithSeats(pen, "gv-table-meeting-round-dressed-white", x, z, ["gv-chair-visitor-coral"], [1, 1, 1, 1]);
    eastWall(pen, [["gv-neon-planet-blue", 2.8], ["gv-poster-planet-plum", 4.6]]);
    if (!deep) return;
    eastWall(pen, [["gv-tapestry-moon", 6.6]]);
    // A small solar system: the lamp is the sun.
    pen.rug(["plush", NIGHT], 4.3, 6.4, 1.8, 2, { shape: "round" });
    scatter(pen, [["gv-lamp-paper-mustard", 4.35, 6.3], ["gv-exercise-ball-coral", 4.72, 5.4], ["gv-exercise-ball-teal", 3.95, 7.1], ["gv-sofa-loveseat-coral", 0.6, 7, 1], ["gv-exercise-ball-mustard", 0.55, 8.3]]);
  },
  front(pen, pathX) {
    const scene = 2.4;
    beds(pen, pathX, ["gravel", "#8f95b0"], 0.1, 2.2);
    alongGarden(pen, pathX, 0.7, ["gv-bush-hydrangea-blue", "gv-rocks-small", "gv-bush-hydrangea-violet", "gv-path-light-teal", "gv-rocks-big", "gv-flowers-lavender"], { scene, east: false });
    pen.rug(["deck", "#c9cfe6"], pathX - 2.3, 1.2, 1.9, 1.8, { shape: "round" });
    scatter(pen, [["gv-model-rocket-teal", pathX - 2.3, 1.2], ["gv-air-balloon-navy", pathX + 1.95, 1.75]]);
  },
};
