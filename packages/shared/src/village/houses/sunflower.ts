import type { HouseDesign } from "../designTypes.js";
import { tableWithSeats } from "../scenes.js";
import { alongGarden, beds, besideWay, drawYard, gateway, type YardThings } from "./gardens.js";
import { cornerThings, eastWall } from "./houseParts.js";
import { aisleCarpet, alongWalls, type WallThings } from "./middles.js";
import { drawPortrait, dress, type Portrait } from "./portrait.js";

const SEAT = "gv-chair-task-teal", TREATS = ["gv-drink-coffee-teal", "gv-food-cookies", "gv-drink-juice-orange", "gv-small-daisies-teal", "gv-food-croissants"];

/** People of a flower farm. */
const PEOPLE: readonly Portrait[] = [
  // Raises seedlings.
  { desk: "gv-desk-plants-honey", at: 0.9, chair: SEAT, wall: [["gv-window-flowers-white", 0.9]], tall: [["gv-shelf-ladder-honey", 2.35]], low: [["gv-planter-long-mixed-honey", 1.1]], near: [["gv-watering-can-mustard", 2.25, 1.2]], beside: [["gv-seedling-tray", 2.4, 0.4]] },
  // Lives with a cat.
  { desk: "gv-desk-dressed-1-honey", at: 2.0, chair: SEAT, wall: [["gv-window-cat-white", 2.0], ["gv-picture-cat-walnut", 0.55]], low: [["gv-bookshelf-low-honey", 1.95, "gv-cat-sleeping-ginger", "gv-small-daisies-teal"]], near: [["gv-cat-bed-coral", 0.6, 0.65], ["gv-pet-bowls-teal", 0.75, 1.55]] },
  // Bakes for everybody.
  { desk: "gv-desk-dressed-3-honey", at: 0.9, chair: SEAT, wall: [["gv-kitchen-mug-shelf-honey", 2.1], ["gv-picture-fruit-white", 0.7]], tall: [["gv-kitchen-counter-teal", 2.35, "gv-food-bread-basket", "gv-toaster-coral"]], low: [["gv-kitchen-counter-teal", 0.55, "gv-stand-mixer-cream"], ["gv-kitchen-drawers-teal", 1.56, "gv-food-croissants"]], near: [["gv-rug-braided-teal", 0.9, 1.9], ["gv-herb-box-honey", 2.2, 1.2]], beside: [["gv-snake-plant-teal", 2.4, 0.4]] },
  // Sews.
  { desk: "gv-desk-round-mustard", aside: true, chair: SEAT, wall: [["gv-tapestry-quilt-coral", 0.95], ["gv-wall-shelf-books-honey", 2.1]], tall: [["gv-sewing-table-honey", 1.7]], low: [["gv-bookshelf-low-honey", 1.05, "gv-teddy-bear-honey", "gv-radio-teal"]], near: [["gv-knitting-basket-coral", 2.5, 1.45]], beside: [["gv-cat-bed-teal", 2.35, 0.5]] },
  // Has seen the world.
  { desk: "gv-desk-writing-honey", at: 2.0, chair: SEAT, onDesk: [["gv-laptop-open-teal", 0, 0]], wall: [["gv-travel-photos-walnut", 1.65]], tall: [["gv-side-table-honey", 0.6, "gv-globe"]], low: [["gv-planter-long-lavender-honey", 1.95]], near: [["gv-parrot-blue", 0.55, 1.15]], beside: [["gv-globe", 0.5, 0.4]] },
  // Walks the dog before work.
  { desk: "gv-desk-bureau-honey", at: 0.9, chair: SEAT, onDesk: [["gv-laptop-open-mustard", 0, 0.15]], wall: [["gv-clock-sunburst-gold", 0.9]], tall: [["gv-bookshelf-narrow-1-honey", 2.4]], low: [["gv-bookshelf-low-honey", 1.1, "gv-book-stack-warm", "gv-photo-frame-hills-honey"]], near: [["gv-dog-sleeping-golden", 2.36, 1.1]], beside: [["gv-pet-bowls-coral", 2.35, 0.35]] },
  // Comes by bicycle.
  { desk: "gv-desk-dressed-2-honey", at: 1.7, chair: SEAT, wall: [["gv-wall-bicycle-coral", 1.6]], low: [["gv-shelf-binders-low-honey", 2.0, "gv-trophy-gold", "gv-small-pilea-teal"]], near: [["gv-rug-flower-mustard", 1.7, 2.0]] },
];

const WALLS: WallThings = { pictures: ["gv-picture-fruit-honey", "gv-picture-leaf-honey"], north: ["gv-planter-long-mixed-honey", "gv-bookshelf-low-honey", "gv-side-table-honey"],
  south: ["gv-planter-long-lavender-honey", "gv-chest-of-drawers-honey", "gv-planter-long-mixed-honey"], spare: [["gv-flower-cart-mustard", 1.5, 1.6]] };
const YARD: YardThings = { ground: ["soil"], west: [["gv-flowers-sunflowers", 0.7, 0.6], ["gv-bench-park-teal", 0.5, 2.0, 1]], east: [["gv-flowers-sunflowers", 0.7, 0.6], ["gv-bush-flowers-yellow", 0.75, 2.1]],
  deck: [["gv-picnic-table-honey", 1.4, 1.1], ["gv-flowers-sunflowers", 3.6, 0.6]] };

/** Yellow stripes, honey wood and sunflowers: the kitchen of a flower farm. */
export const SUNFLOWER_HOUSE: HouseDesign = {
  id: "sunflower", name: { en: "Sunflower house", th: "บ้านทานตะวัน" },
  looks: [
    { form: "row", colour: "#e0912a", carpet: "#2c7a74", shell: { floor: ["planks", "#deb273"], wall: ["stripes", "#f0b93c"], outside: ["siding", "#e8b04a"] } },
    { form: "court", colour: "#7a5cb8", carpet: "#5b4a94", shell: { floor: ["planks", "#cfa06a"], wall: ["stripes", "#8a6cc4"], outside: ["siding", "#8468bd"] } },
  ],
  place: (pen, place) => drawPortrait(pen, place, PEOPLE, TREATS),
  middle(pen, middle) { aisleCarpet(pen, middle, "#c9762f", "#f3d48a"); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, { style: { carpet } }) {
    const { deep } = corner, x = 2.7, z = deep ? 4 : 2.95;
    pen.rug(["plush", carpet], x, z, 4.2, 2.8);
    pen.against("north", "gv-flower-cart-mustard", 3.95);
    pen.hang("gv-board-menu-walnut", 2.0); pen.hang("gv-wreath-sun", 0.7);
    dress(pen, pen.against("north", "gv-cafe-counter-honey", 1.1), ["gv-coffee-machine-coral", "gv-drink-teapot-teal", "gv-drink-mug-mustard"]);
    dress(pen, tableWithSeats(pen, "gv-cafe-table-long-honey", x, z, ["gv-cafe-chair-ladder-teal"], [3, 0, 3, 0]), ["gv-food-croissants", "gv-vase-sunflowers-teal", "gv-tea-set-teal"]);
    eastWall(pen, corner, [["gv-window-curtained-mustard", 2.9]]);
    if (!deep) return;
    eastWall(pen, corner, [["gv-picture-fruit-white", 5.4], ["gv-coat-hooks-honey", 7.4]]);
    // A chair to read in, and a board for the plans of the day.
    cornerThings(pen, corner, [["gv-lamp-tripod-mustard", 4.75, 5.9], ["gv-wing-chair-teal", 4.55, 6.8, 3], ["gv-side-table-honey", 4.7, 7.75]]);
    cornerThings(pen, corner, [["gv-whiteboard-easel-honey", 0.65, 7.0], ["gv-umbrella-stand-teal", 0.5, 8.3]]);
  },
  front(pen, front) {
    const scene = 4.4;
    beds(pen, front, ["soil"], 0.1, 1.5);
    alongGarden(pen, front, 0.8, ["gv-flowers-sunflowers", "gv-flowers-sunflowers", "gv-flowers-marigolds-orange", "gv-flowers-sunflowers", "gv-pumpkin-patch"], { scene, sceneEast: 1.8 });
    besideWay(pen, front, [["gv-scarecrow-coral", 1.25, 1.1], ["gv-beehive", 3.35, 0.9]], [["gv-tree-golden-shower", 0.85, 1.5]]);
    alongGarden(pen, front, 2.2, ["gv-fence-picket-straight-white"], { air: 0 });
  },
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way) => gateway(pen, way, { gate: "gv-rose-arch-yellow", mat: "gv-doormat-plain-teal", light: "gv-path-light-mustard" }),
};
