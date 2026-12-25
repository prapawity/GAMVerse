import type { HouseDesign } from "../designTypes.js";
import { tableWithSeats } from "../scenes.js";
import { acrossTheAisle, frontGarden, isDeep, places, teamSeats, type FrontGarden } from "./houseParts.js";
import { dress, scatter, type Portrait } from "./portrait.js";

const TREATS = ["gv-drink-can-tomato", "gv-food-snack-bowl", "gv-food-fries", "gv-drink-can-teal", "gv-drink-coffee-to-go-coral", "gv-food-donuts"];

const NORTH: readonly Portrait[] = [
  { desk: "gv-desk-gaming-aqua", at: 1.1, chair: "gv-chair-mesh-teal", wall: [["gv-neon-planet-blue", 1.05]], tall: [["gv-capsule-machine-mustard", 2.6]], near: [["gv-robot-helper-coral", 2.35, 1.6]] },
  { desk: "gv-desk-coder-dark", at: 2.1, chair: "gv-chair-mesh-plum", wall: [["gv-neon-cat-pink", 2.1]], tall: [["gv-arcade-cat-rose", 0.6]], near: [["gv-cat-bed-plum", 0.65, 1.8]] },
  { desk: "gv-desk-gaming-pink", at: 1.1, chair: "gv-chair-mesh-coral", wall: [["gv-neon-heart-pink", 1.1], ["gv-poster-planet-navy", 2.45]], tall: [["gv-side-table-dark", 2.58, "gv-lava-lamp-candy"]], near: [["gv-snake-plant-white", 2.6, 1.3]] },
  { desk: "gv-desk-dressed-2-dark", at: 2.1, chair: "gv-chair-gaming-navy", wall: [["gv-neon-music-blue", 2.1]], tall: [["gv-speaker-tower-navy", 0.55]], near: [["gv-guitar-electric-coral", 0.6, 1.4]] },
  { desk: "gv-desk-artist-dark", at: 0.9, chair: "gv-chair-task-plum", wall: [["gv-neon-bolt-yellow", 0.9]], tall: [["gv-arcade-space-teal", 2.4]], near: [["gv-boombox-coral", 2.4, 1.6]] },
];
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-gaming-violet", at: 1.15, chair: "gv-chair-mesh-plum", low: [["gv-shelf-binders-low-dark", 0.96, "gv-robot-toy-coral", "gv-trophy-gold"]], near: [["gv-snake-plant-white", 2.6, 0.5]] },
  { desk: "gv-desk-dressed-4-dark", at: 2.05, chair: "gv-chair-gaming-coral", low: [["gv-stage-keyboard-coral", 2.01]], near: [["gv-guitar-amp-coral", 0.6, 0.5]] },
  { desk: "gv-desk-gaming-lime", at: 1.15, chair: "gv-chair-mesh-teal", low: [["gv-bookshelf-low-dark", 1.02, "gv-boombox-mustard", "gv-lava-lamp-lime"]], near: [["gv-big-cactus-navy", 2.6, 0.5]] },
  { desk: "gv-desk-coder-dark", at: 2.05, chair: "gv-chair-task-hoodie-navy", low: [["gv-exercise-bike-plum", 2.23]], near: [["gv-dog-sleeping-shiba", 0.62, 0.55]] },
  { desk: "gv-desk-gaming-sunset", at: 1.15, chair: "gv-chair-task-mustard", low: [["gv-shelf-binders-low-dark", 0.96, "gv-headphones-stand-coral", "gv-rubber-duck-yellow"]], near: [["gv-lamp-paper-rose", 2.6, 0.5]] },
];

const FRONT: FrontGarden = {
  ground: ["asphalt", "#4a4568"],
  landmark: { width: 3.2, draw(pen, x) { pen.put("gv-portal-ring-violet", x + 1.5, 1.35); } },
  beside: [["gv-ticket-booth-plum", 0.65, 1.2]],
  scenes: [
    [["gv-ping-pong-navy", 1.35, 1.2]],
    [["gv-bicycle-mustard", 1.2, 0.7], ["gv-planter-long-mixed-dark", 1.2, 1.9]],
    [["gv-bench-park-navy", 1.3, 0.8], ["gv-planter-long-snake-dark", 1.3, 1.9]],
    [["gv-scooter-coral", 1.2, 0.8], ["gv-planter-long-lavender-dark", 1.3, 1.9]],
    [["gv-topiary-cat-deep", 0.8, 1.2], ["gv-topiary-bunny-violet", 2.05, 1.2]],
  ],
};

/** Dark walls full of neon, and more game machines than anybody needs. */
export const ARCADE_HOUSE: HouseDesign = {
  id: "arcade", name: { en: "Arcade house", th: "บ้านเกมเซ็นเตอร์" }, colour: "#7a4fc0",
  look: { floor: ["carpet", "#4b4a7c"], wall: ["plaster", "#4b3a80"], outside: ["siding", "#6a4fae"] },
  nook: places(NORTH, SOUTH, TREATS),
  corner(pen, people) {
    const deep = isDeep(pen), x = pen.width / 2, z = deep ? 4.7 : 3.3;
    pen.against("north", deep ? "gv-dance-machine-plum" : "gv-arcade-duel-mustard", 1.2);
    pen.against("north", "gv-claw-machine-rose", 2.95);
    pen.hang("gv-neon-coffee-yellow", 4.4); dress(pen, pen.against("north", "gv-cafe-counter-short-navy", 4.4), ["gv-coffee-machine-coral"]);
    pen.rug(["plush", "#7b3fae"], x, z, 4.6, 3.1);
    tableWithSeats(pen, "gv-table-meeting-6-dressed-dark", x, z, ["gv-chair-gaming-teal", "gv-chair-gaming-rose", "gv-chair-gaming-mustard"], teamSeats(people));
    if (!deep) {
      pen.put("gv-capsule-machine-rose", 4.8, 5.25); pen.put("gv-flip-chart-coral", 0.6, 5.2);
      acrossTheAisle(pen, people, ["gv-planter-long-snake-dark", "gv-record-crate-walnut", "gv-planter-long-mixed-dark"]); return;
    }
    scatter(pen, [["gv-racing-seat-coral", 4.45, 7.5], ["gv-tv-wheels-chart", 1.08, 7.1]]);
  },
  front(pen, pathX) { frontGarden(pen, pathX, FRONT); },
};
