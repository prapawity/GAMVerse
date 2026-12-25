import type { HouseDesign } from "../designTypes.js";
import { aisleScene, people, type AisleScene } from "./aisleScenes.js";
import { alongGarden, beds, besideWay, drawYard, type YardThings } from "./gardens.js";
import { coffeeCounter, cornerThings, eastWall } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { dress, type Portrait } from "./portrait.js";
import { COFFEE, inColours, laneGate, teamTable, type Swaps } from "./setOneParts.js";

const SEAT = "gv-chair-office-navy", TREATS = ["gv-drink-coffee-teal", "gv-small-daisies-teal", "gv-drink-mug-mustard", "gv-notebook-coral"];

/** The office of a flower farm: who sits at the north wall. */
const NORTH: readonly Portrait[] = [
  // Plans what is sown, and when.
  { desk: "gv-desk-dressed-2-walnut", at: 0.95, chair: SEAT, wall: [["gv-board-cork-walnut", 1.05]], tall: [["gv-bookshelf-narrow-1-walnut", 2.4]] },
  // Talks to the shops.
  { desk: "gv-desk-dressed-4-walnut", at: 2.05, chair: SEAT, wall: [["gv-window-flowers-white", 2.05]], near: [["gv-monstera-teal", 0.65, 0.75]] },
  // Draws the labels for the seed bags.
  { desk: "gv-desk-artist-walnut", aside: true, chair: SEAT, wall: [["gv-picture-leaf-white", 0.45]], tall: [["gv-bookshelf-wide-1-walnut", 1.95]] },
  // Pays the bills.
  { desk: "gv-desk-ledger-walnut", at: 0.95, chair: SEAT, wall: [["gv-calendar-coral", 0.95]], tall: [["gv-filing-cabinet-4-teal", 2.4]] },
  // Brought plants from everywhere.
  { desk: "gv-desk-plants-walnut", at: 2.05, chair: SEAT, wall: [["gv-wall-shelf-plants-walnut", 2.05]], tall: [["gv-shelf-ladder-walnut", 0.65]] },
  // Sells to other countries.
  { desk: "gv-desk-writing-walnut", at: 0.95, chair: SEAT, onDesk: [["gv-laptop-open-teal", 0, 0]], wall: [["gv-picture-world-map-white", 1.3]], tall: [["gv-side-table-walnut", 2.4, "gv-globe"]] },
  // Photographs each flower.
  { desk: "gv-desk-dressed-3-walnut", at: 2.05, chair: SEAT, wall: [["gv-window-cat-white", 2.0]], tall: [["gv-filing-cabinet-2-teal", 0.6, "gv-camera-coral"]] },
  // Works on her feet.
  { desk: "gv-desk-standing-dressed-walnut", at: 1.0, chair: "gv-stool-drafting-navy", wall: [["gv-clock-sunburst-gold", 1.0]], near: [["gv-olive-tree-teal", 2.4, 0.7]] },
];
/** Who sits at the south wall and looks at us. */
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-3-walnut", at: 0.95, chair: SEAT, low: [["gv-shelf-binders-low-walnut", 1.0]], near: [["gv-lamp-floor-mustard", 2.4, 0.55]] },
  // Walks the dog before work.
  { desk: "gv-desk-dressed-1-walnut", at: 2.05, chair: SEAT, low: [["gv-planter-long-mixed-walnut", 1.98]], near: [["gv-dog-sleeping-golden", 0.63, 1.35]] },
  { desk: "gv-desk-dressed-4-walnut", at: 0.95, chair: SEAT, low: [["gv-chest-of-drawers-walnut", 0.95, "gv-vase-sunflowers-teal"]], near: [["gv-snake-plant-teal", 2.4, 0.6]] },
  { desk: "gv-desk-coder-walnut", at: 2.05, chair: SEAT, low: [["gv-bookshelf-low-walnut", 1.98, "gv-book-stack-warm", "gv-photo-frame-hills-walnut"]], near: [["gv-monstera-teal", 0.65, 0.75]] },
  { desk: "gv-desk-bureau-walnut", at: 0.95, chair: SEAT, onDesk: [["gv-laptop-open-mustard", 0, 0.15]], low: [["gv-planter-long-lavender-walnut", 1.02]], near: [["gv-parrot-blue", 2.35, 1.1]] },
  { desk: "gv-desk-dressed-2-walnut", at: 2.05, chair: SEAT, low: [["gv-shelf-binders-low-walnut", 1.98, "gv-radio-teal"]], near: [["gv-rubber-plant-teal", 0.6, 0.7]] },
  { desk: "gv-desk-ledger-walnut", at: 0.95, chair: SEAT, low: [["gv-bookshelf-low-walnut", 1.02, "gv-small-tulips-teal", "gv-trophy-gold"]], near: [["gv-lamp-tripod-mustard", 2.4, 0.6]] },
  { desk: "gv-desk-artist-walnut", at: 2.05, chair: SEAT, low: [["gv-planter-long-mixed-walnut", 1.98]], near: [["gv-easel-flowers", 0.63, 0.75]] },
];

/** The second house of this design grows lavender. */
const LAVENDER: Swaps = { teal: "navy", mustard: "rose", coral: "navy" }, SEATS: Swaps = { navy: "plum" };
const PLACES = [people(NORTH, SOUTH, TREATS), people(inColours(NORTH, LAVENDER, SEATS), inColours(SOUTH, LAVENDER, SEATS), TREATS)] as const;

const WALLS: WallThings = { pictures: ["gv-picture-leaf-white", "gv-picture-rice-field-white"], north: ["gv-planter-long-mixed-walnut", "gv-shelf-binders-low-walnut", "gv-bookshelf-low-walnut"],
  south: ["gv-planter-long-lavender-walnut", "gv-bookshelf-low-walnut", "gv-planter-long-mixed-walnut"], spare: [["gv-table-stand-up-dressed-walnut", 1.5, 1.1], ["gv-olive-tree-white", 0.7, 2.2]] };
/** A table for a short talk beside the flowers. */
const BENCH: AisleScene["group"] = [["gv-planter-long-mixed-walnut", -0.5, 0.75], ["gv-table-stand-up-dressed-walnut", 1.0, 0.85]];
const MIDDLES: readonly AisleScene[] = [{ runner: "gv-runner-flowers-gold", picture: "gv-floor-sunflower-gold", group: BENCH }, { runner: "gv-runner-flowers-violet", picture: "gv-floor-sunflower-violet", group: BENCH }];
const YARD: YardThings = { ground: ["soil"], west: [["gv-flowers-lavender", 0.7, 0.55], ["gv-bench-park-white", 0.5, 2.0, 1]], east: [["gv-flowers-lavender", 0.7, 0.55], ["gv-bush-flowers-violet", 0.7, 2.2]],
  deck: [["gv-picnic-table-honey", 1.4, 1.1], ["gv-flowers-sunflowers", 3.8, 0.6]] };
/** What grows at the wall, and in the row behind the fence. */
const BEDS = [{ low: ["gv-flowers-marigolds-orange", "gv-flowers-daisies-white", "gv-flowers-marigolds-yellow"], high: ["gv-flowers-sunflowers"] }, { low: ["gv-flowers-daisies-violet", "gv-flowers-roses-white", "gv-flowers-daisies-pink"], high: ["gv-flowers-lavender"] }] as const;

/** Yellow stripes, dark wood on a light floor, and a field of sunflowers before the windows. */
export const SUNFLOWER_HOUSE: HouseDesign = {
  id: "sunflower", name: { en: "Sunflower house", th: "บ้านทานตะวัน" },
  looks: [
    { form: "row", colour: "#e0912a", carpet: "#23665f", shell: { floor: ["planks", "#f3d9a4"], wall: ["stripes", "#f0b93c"], outside: ["siding", "#e8b04a"] } },
    { form: "court", colour: "#7a5cb8", carpet: "#4a2f86", shell: { floor: ["planks", "#f2e7d3"], wall: ["stripes", "#8a6cc4"], outside: ["siding", "#8468bd"] } },
  ],
  place: (pen, place, house) => PLACES[house.look]!(pen, place, house),
  middle(pen, middle, { look }) { aisleScene(pen, middle, MIDDLES[look]!); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, { people: count, look, style: { carpet } }) {
    const { deep } = corner, chair = look ? "gv-chair-visitor-plum" : "gv-chair-visitor-navy";
    // The landmark, and beside it the screen that everybody at the table sees.
    pen.against("north", look ? "gv-honeycomb-shelf" : "gv-sunflower-bay", 1.45);
    pen.hang("gv-wall-tv-chart", 3.98); dress(pen, pen.against("north", "gv-shelf-binders-low-walnut", 3.98), deep ? ["gv-small-daisies-teal"] : COFFEE);
    teamTable(pen, corner, count, { wood: "walnut", chairs: [chair], carpet: ["plush", carpet], z: 4.0, things: [["gv-sheet-flower-plan", 0, 0], [look ? "gv-vase-tulips-purple" : "gv-vase-sunflowers-teal", -1.1, -0.15], ["gv-laptop-open-silver", 1.0, 0.25], ["gv-drink-coffee-mustard", 0.95, -0.4]] });
    eastWall(pen, corner, [["gv-window-curtained-mustard", 2.9], ["gv-coat-hooks-walnut", 6.6]]);
    if (!deep) return;
    coffeeCounter(pen, corner, "gv-kitchen-counter-wide-white", 4.1, 6.55, ["gv-coffee-machine-coral", "gv-food-fruit-bowl"]);
    cornerThings(pen, corner, [["gv-wing-chair-teal", 4.55, 7.85, 3], ["gv-kanban-wheels", 1.1, 6.5], ["gv-printer-small-walnut", 0.65, 8.15]]);
  },
  front(pen, front, { look }) {
    const { low, high } = BEDS[look]!, scene = 3;
    beds(pen, front, ["soil"], 0.1, 2.2);
    alongGarden(pen, front, 0.6, low, { scene: 0.2, sceneEast: 0.2 });
    alongGarden(pen, front, 1.6, high, { scene, sceneEast: 0.2, air: 0.05 });
    alongGarden(pen, front, 2.2, ["gv-fence-picket-straight-white"], { air: 0, scene });
    besideWay(pen, front, [[look ? "gv-flower-cart-plum" : "gv-flower-cart-teal", 1.5, 1.8]]);
  },
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way, { look }) => laneGate(pen, way, look ? "flower-violet" : "flower-gold", look ? "plum" : "teal"),
};
