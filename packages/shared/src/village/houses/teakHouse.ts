import type { HouseDesign } from "../designTypes.js";
import { aisleScene, people, type AisleScene } from "./aisleScenes.js";
import { alongGarden, besideWay, drawYard, type YardThings } from "./gardens.js";
import { coffeeCounter, cornerThings, eastWall } from "./houseParts.js";
import { alongWalls, type WallThings } from "./middles.js";
import { dress, type Loose, type Portrait } from "./portrait.js";
import { COFFEE, inColours, laneGate, teamTable, type Swaps } from "./setOneParts.js";

const TREATS = ["gv-drink-coffee-teal", "gv-orchid-white", "gv-drink-mug-mustard", "gv-notebook-coral"];
type SeatColour = "teal" | "coral" | "mustard" | "rose";
const chair = (colour: SeatColour) => `gv-chair-rattan-${colour}`;

/** An office in an old Thai house: who sits at the north wall. */
const NORTH: readonly Portrait[] = [
  // Grows orchids.
  { desk: "gv-desk-dressed-4-honey", at: 0.95, chair: chair("rose"), wall: [["gv-blind-bamboo-natural", 0.98]], tall: [["gv-side-table-honey", 2.35, "gv-orchid-pink"]] },
  // Works for the farmers.
  { desk: "gv-desk-dressed-2-honey", at: 2.05, chair: chair("teal"), wall: [["gv-picture-rice-field-gold", 2.05]], tall: [["gv-filing-cabinet-4-teal", 0.6]] },
  // Keeps the old books.
  { desk: "gv-desk-ledger-honey", aside: true, chair: chair("mustard"), tall: [["gv-bookshelf-wide-1-honey", 1.95]] },
  // Brings the goods to the market.
  { desk: "gv-desk-dressed-1-honey", at: 0.95, chair: chair("coral"), wall: [["gv-picture-floating-market-gold", 1.0]], tall: [["gv-shelf-ladder-honey", 2.35]] },
  // Knows each temple.
  { desk: "gv-desk-writing-honey", at: 2.05, chair: chair("teal"), onDesk: [["gv-laptop-open-silver", 0, 0]], wall: [["gv-picture-temple-gold", 2.05]], near: [["gv-bamboo-planter-white", 0.7, 0.6]] },
  // Weaves at home.
  { desk: "gv-desk-artist-honey", at: 0.95, chair: chair("rose"), wall: [["gv-tapestry-woven-rose", 0.95]], tall: [["gv-bookshelf-narrow-1-honey", 2.4]] },
  // Feeds the fish of the house.
  { desk: "gv-desk-dressed-3-honey", at: 2.05, chair: chair("coral"), wall: [["gv-picture-koi-gold", 2.05]], tall: [["gv-side-table-honey", 0.6, "gv-fish-bowl-goldfish"]] },
  // Takes care of the money.
  { desk: "gv-desk-coder-honey", at: 0.95, chair: chair("mustard"), wall: [["gv-calendar-teal", 0.95]], tall: [["gv-filing-cabinet-4-coral", 2.42]] },
];
/** Who sits at the south wall and looks at us. */
const SOUTH: readonly Portrait[] = [
  { desk: "gv-desk-dressed-1-honey", at: 0.95, chair: chair("teal"), low: [["gv-bookshelf-low-honey", 1.05, "gv-orchid-yellow", "gv-book-stack-warm"]], near: [["gv-peace-lily-white", 2.4, 0.65]] },
  { desk: "gv-desk-dressed-3-honey", at: 2.05, chair: chair("rose"), low: [["gv-planter-long-snake-honey", 1.98]], near: [["gv-lamp-paper-cream", 0.6, 0.55]] },
  // Plays the ranat after work.
  { desk: "gv-desk-ledger-honey", at: 0.95, chair: chair("coral"), low: [["gv-ranat-coral", 1.05]], near: [["gv-bamboo-planter-white", 2.3, 0.6]] },
  { desk: "gv-desk-dressed-4-honey", at: 2.05, chair: chair("mustard"), low: [["gv-shelf-binders-low-honey", 1.98, "gv-trophy-gold", "gv-orchid-pink"]], near: [["gv-lotus-jar-blue", 0.6, 0.7]] },
  { desk: "gv-desk-dressed-2-honey", at: 0.95, chair: chair("teal"), low: [["gv-chest-of-drawers-honey", 0.95, "gv-tea-set-teal"]], near: [["gv-monstera-white", 2.3, 0.75]] },
  { desk: "gv-desk-plants-honey", at: 2.05, chair: chair("coral"), low: [["gv-planter-long-mixed-honey", 1.98]], near: [["gv-cat-sitting-siamese", 0.65, 1.1]] },
  { desk: "gv-desk-bureau-honey", at: 0.95, chair: chair("mustard"), onDesk: [["gv-laptop-open-silver", 0, 0.15]], low: [["gv-shelf-binders-low-honey", 1.0]], near: [["gv-bonsai-teal", 2.4, 0.5]] },
  { desk: "gv-desk-coder-honey", at: 2.05, chair: chair("rose"), low: [["gv-bookshelf-low-honey", 1.98, "gv-orchid-violet", "gv-photo-frame-hills-honey"]], near: [["gv-lamp-paper-cream", 0.6, 0.55]] },
];

/** The second house: every second person sits at a low desk, on a cushion with a back to lean on. */
const TERRACOTTA: Swaps = { honey: "birch", gold: "gold" }, LOW_DESK = "gv-coffee-table-plain-birch";
const LOW_WORK: readonly (readonly Loose[])[] = [[["gv-monitor-wide", 0, -0.15], ["gv-orchid-pink", -0.52, -0.1]], [["gv-laptop-open-teal", 0, 0.05], ["gv-lucky-bamboo-teal", -0.5, 0]], [["gv-laptop-open-rose", 0, 0.05], ["gv-pen-cup-teal", 0.5, -0.1]]];
const onTheFloor = (row: readonly Portrait[], first: number): Portrait[] => inColours(row, TERRACOTTA).map((portrait, i) => (i % 2 !== first || portrait.aside ? portrait : { ...portrait, desk: LOW_DESK, chair: portrait.chair.replace("chair-rattan", "seat-khwan"), onDesk: LOW_WORK[i % LOW_WORK.length]! }));
const PLACES = [people(NORTH, SOUTH, TREATS), people(onTheFloor(NORTH, 0), onTheFloor(SOUTH, 1), TREATS)] as const;

const WALLS: WallThings = { pictures: ["gv-picture-temple-gold", "gv-picture-rice-field-gold"], north: ["gv-shelf-binders-low-honey", "gv-planter-long-snake-honey", "gv-bookshelf-low-honey"],
  south: ["gv-lotus-jar-blue", "gv-planter-long-mixed-honey", "gv-bookshelf-low-honey"], spare: [["gv-table-stand-up-dressed-honey", 1.5, 1.1], ["gv-bamboo-planter-white", 0.75, 2.0]] };
/** Water with a lotus between two poufs. */
const LOTUS: AisleScene["group"] = [["gv-pouf-knitted-coral", -1.0, 0.8], ["gv-lotus-jar-blue", 0, 0.8], ["gv-pouf-knitted-coral", 1.0, 0.8]];
const MIDDLES: readonly AisleScene[] = [{ runner: "gv-runner-straw-natural", picture: "gv-floor-lotus-red", group: LOTUS }, { runner: "gv-runner-straw-moss", picture: "gv-floor-lotus-green", group: LOTUS }];
const YARD: YardThings = { ground: ["deck", "#a16136"], west: [["gv-lotus-jar-blue", 0.6, 0.65], ["gv-bench-park-honey", 0.5, 2.1, 1]], east: [["gv-lotus-jar-blue", 0.6, 0.65], ["gv-bush-hibiscus-red", 0.75, 2.2]],
  boards: ["deck", "#a16136"], deck: [["gv-lotus-jar-blue", 0.6, 0.65], ["gv-bench-park-honey", 2.2, 0.55], ["gv-orchid-pink", 3.8, 0.5]] };

/** Dark teak planks and rattan chairs around an open terrace, with a small sala to talk in. */
export const TEAK_HOUSE: HouseDesign = {
  id: "teak", name: { en: "Teak house", th: "เรือนไม้สัก" },
  looks: [
    { form: "court", colour: "#8a4a2c", carpet: "#2c5a46", shell: { floor: ["planks", "#6b3a27"], wall: ["wood", "#a2562f"], outside: ["wood", "#7a4024"] } },
    { form: "step", colour: "#2f6a63", carpet: "#1f5a55", shell: { floor: ["slabs", "#733726"], wall: ["wood", "#2f7a70"], outside: ["wood", "#2b5f5a"] } },
  ],
  place: (pen, place, house) => PLACES[house.look]!(pen, place, house),
  middle(pen, middle, { look }) { aisleScene(pen, middle, MIDDLES[look]!); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, { people: count, look, style: { carpet } }) {
    const { deep } = corner, wood = look ? "birch" : "honey";
    // A small sala with seats for three; in the second house a large kite on the wall, and one drum.
    if (look) { pen.hang("gv-wall-kite", 1.55); pen.put("gv-long-drum-coral", 0.5, 0.5); } else pen.against("north", "gv-sala-seat-red", 1.52);
    pen.hang("gv-wall-tv-chart", 4.0); dress(pen, pen.against("north", `gv-shelf-binders-low-${wood}`, 4.0), deep ? ["gv-orchid-pink"] : COFFEE);
    teamTable(pen, corner, count, { wood, chairs: [chair("mustard"), chair("coral"), chair("mustard")], carpet: ["plush", carpet], z: 4.1, things: [["gv-tea-set-teal", 0, 0], ["gv-laptop-open-silver", 1.0, 0.25], ["gv-book-open-coral", -1.0, 0.2], ["gv-orchid-white", -1.05, -0.3]] });
    eastWall(pen, corner, [["gv-tapestry-woven-rose", 2.7], ["gv-mask-lion-mustard", 4.6]]);
    if (!deep) return;
    coffeeCounter(pen, corner, `gv-kitchen-counter-wide-${look ? "white" : "walnut"}`, 4.1, 6.8, ["gv-coffee-machine-coral", "gv-food-fruit-bowl"]);
    cornerThings(pen, corner, [["gv-lotus-jar-blue", 4.65, 8.2], ["gv-sofa-wood-coral", 1.3, 6.85], ["gv-lamp-paper-cream", 0.55, 8.3]]);
  },
  front(pen, front) {
    const scene = 3.2;
    alongGarden(pen, front, 0.7, ["gv-lotus-jar-blue", "gv-bush-hibiscus-red", "gv-flowers-marigolds-yellow", "gv-bush-hibiscus-pink"], { scene, sceneEast: 1.8 });
    alongGarden(pen, front, 2.2, ["gv-fence-bamboo-straight"], { air: 0, scene, sceneEast: 1.8 });
    besideWay(pen, front, [["gv-tree-frangipani-pink", 1.5, 1.4]], [["gv-spirit-house-gold", 0.75, 1.75]]);
  },
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way, { look }) => laneGate(pen, way, look ? "teak-green" : "teak-red", look ? "teal" : "coral"),
};
