import { ArtGrid, type ArtEffect, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { single, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, HONEY, INK, MUSTARD, OAK, PAPER, PLUM, ROSE, TEAL, WALNUT, rgb, tone, wood } from "../materials.js";
import {
  BREAD, CRUST, EGG_WHITE, GLASS, LEAF, LEAF_DARK, RED, YOLK, decal, drawFront, drawTop, oval, plate, steam,
  type Palette,
} from "./kitchenParts.js";

// Meals and snacks from all over. The 2D view looks down on food, so the picture on top matters most.

const CREAM_WHITE: Rgb = rgb("#fff6e6");
const CHEESE: Rgb = rgb("#ffc94d");
const PATTY: Rgb = rgb("#7a4530");
const SALMON: Rgb = rgb("#ff8f6b");
const NORI: Rgb = rgb("#2f4a43");
const RICE: Rgb = rgb("#fffdf6");

/** A slice of toast seen from above: two round shoulders, a brown crust, a small fried egg in its middle. */
const TOAST_TOP = [
  "..ccccccccccccc..",
  ".ccbbbbbbbbbbbcc.",
  "ccbbbbbbbbbbbbbcc",
  "ccbbbbbbbbbbbbbcc",
  ".ccbbbbbbbbbbbcc.",
  ".cbbbbwwwwbbbbbc.",
  ".cbbbwwwwwwwbbbc.",
  ".cbbwwwyyywwwbbc.",
  ".cbbwwyYyyywwbbc.",
  ".cbbwwyyyyywwbbc.",
  ".cbbbwwyyywwbbbc.",
  ".cbbbbwwwwwbbbbc.",
  ".cbbbbbbbbbbbbbc.",
  ".cbbbbbbbbbbbbbc.",
  ".ccccccccccccccc.",
] as const;
function toastPlate(): ArtGrid {
  const grid = new ArtGrid(24, 6, 21), crust = rgb("#a9581f");
  oval(grid, 12, 0, 10.5, 10, 8.5, 1, tone(PAPER, 0.85));
  oval(grid, 12, 1, 10.5, 12, 10.5, 1, PAPER);
  const isToast = (u: number, _v: number, t: number) => TOAST_TOP[t]![u] !== ".";
  grid.shape(3, 2, 2, 17, 4, 15, isToast, crust);
  drawTop(grid, 3, 5, 2, TOAST_TOP, { c: crust, b: rgb("#f3bf72"), w: EGG_WHITE, y: YOLK, Y: rgb("#ffe7a0") });
  return grid;
}

/** A tall burger. Its layers stand out one above the other: bun, meat, melting cheese, tomato, wavy lettuce, bun with sesame. */
function burger(): ArtGrid {
  const grid = new ArtGrid(22, 22, 15), bun = rgb("#eda94e"), cx = 11, cz = 7.5;
  oval(grid, cx, 0, cz, 9, 6, 3, tone(bun, 0.95));
  oval(grid, cx, 3, cz, 10, 6.5, 4, PATTY);
  oval(grid, cx, 7, cz, 10, 6.5, 2, CHEESE);
  for (const [x, low] of [[5, 4], [13, 5]] as const) decal(grid, x, low, ["yyyy", ".yy."], { y: CHEESE });
  oval(grid, cx, 9, cz, 9, 6, 2, RED);
  grid.shape(0, 11, 0, 22, 2, 15, (u, _v, t) => {
    const dx = (u + 0.5 - cx) / 11, dz = (t + 0.5 - cz) / 7.5;
    return Math.hypot(dx, dz) < 0.92 + 0.08 * Math.cos(Math.atan2(dz, dx) * 10);
  }, rgb("#8fd06a"));
  oval(grid, cx, 13, cz, 9.5, 6, 3, bun);
  oval(grid, cx, 16, cz, 8, 5, 2, tone(bun, 1.1));
  oval(grid, cx, 18, cz, 5.5, 3, 1, tone(bun, 1.18));
  for (const [x, z] of [[6, 6], [10, 5], [14, 6], [8, 9], [13, 9]] as const) paintTop(grid, x, z, 2, 1, CREAM_WHITE);
  return trimmedTop(grid, 19);
}
/** The same grid without the empty layers above `high`. */
function trimmedTop(grid: ArtGrid, high: number): ArtGrid {
  return new ArtGrid(grid.nx, high, grid.nz).add(grid, 0, 0, 0);
}
/** Colours a patch of whatever lies on top there. */
function paintTop(grid: ArtGrid, x: number, z: number, wide: number, deep: number, colour: Rgb): void {
  for (let k = 0; k < wide * deep; k += 1) {
    const px = x + (k % wide), pz = z + Math.floor(k / wide);
    let y = grid.ny - 1;
    while (y > 0 && !grid.at(px, y, pz)) y -= 1;
    grid.set(px, y, pz, colour);
  }
}

/** Red card box, fries in all directions. */
function fries(): ArtGrid {
  const grid = new ArtGrid(11, 15, 8),
    fry = rgb("#ffd257");
  const sticks: readonly [x: number, z: number, height: number][] = [
    [1, 2, 11], [3, 1, 14], [5, 2, 13], [7, 1, 15], [9, 2, 11], [2, 4, 12], [4, 4, 11], [6, 4, 13], [8, 4, 12], [3, 5, 9],
    [7, 5, 10],
  ];
  grid
    .box(0, 0, 0, 11, 7, 1, tone(RED, 0.85))
    .box(0, 0, 1, 1, 7, 6, RED)
    .box(10, 0, 1, 1, 7, 6, RED)
    .box(1, 0, 1, 9, 5, 6, tone(fry, 0.8));
  sticks.forEach(([x, z, height], i) =>
    grid.box(x, 5, z, 2, height - 5, 2, (_x, _y, _z, u) => tone(fry, u === 0 ? 1.25 : i % 2 === 0 ? 1 : 0.9)),
  );
  grid.box(0, 0, 7, 11, 7, 1, (_x, _y, _z, u, v) => (v > 4 && Math.abs(u - 5) < (v - 4) * 1.6 ? null : RED));
  drawFront(grid, 4, 1, 7, ["w.w", "www", ".w."], { w: CREAM_WHITE });
  return grid;
}

const PIZZA_TOP = [
  ".....cccccc.....",
  "...cckkkkkkcc...",
  "..ckkkkkyykkkc..",
  ".ckkrrkkkkkgkkc.",
  ".ckrRrrkykrrkkc.",
  "ckkrrrrkkrRrrkkc",
  "ckykrrkkkrrrrkkc",
  "ckkkkgkkkkrrkykc",
  "ckkyggkbkkkkkkkc",
  "ckkkkkkkkykbkkkc",
  "ckrrkkkkkkkkrrkc",
  ".crRrkykkgkrRrc.",
  ".ckrrkkkggkrrkc.",
  "..ckkkbkkkkkkc..",
  "...cckkkkykcc...",
  ".....cccccc.....",
];
/** Pizza on a board; one slice is being pulled away. */
function pizza(): ArtGrid {
  const grid = new ArtGrid(23, 4, 20);
  const palette = { c: CRUST, k: rgb("#ffcf5e"), y: rgb("#ffe79a"), r: rgb("#d8432f"), R: rgb("#f0705a"), g: LEAF_DARK, b: INK };
  grid
    .roundTop(0, 0, 0, 20, 2, 20, 7, wood(OAK.colour, 6))
    .box(19, 0, 5, 4, 2, 4, wood(OAK.colour, 6))
    .box(21, 0, 6, 1, 2, 2, null);
  const pie = new ArtGrid(16, 2, 16).cylinder(8, 0, 8, 8, 1, BREAD);
  drawTop(pie, 0, 1, 0, PIZZA_TOP, palette);
  const slice = (u: number, _v: number, t: number) => u <= t * 0.8 + 0.5 && Math.hypot(u, t) < 8.4;
  pie.shape(8, 0, 8, 8, 2, 8, slice, null);
  grid.add(pie, 1, 2, 1);
  return grid
    .shape(11, 2, 11, 8, 1, 9, slice, BREAD)
    .shape(11, 3, 11, 8, 1, 9, slice, (_x, _y, _z, u, _v, w) =>
      Math.hypot(u, w) > 6.8 ? CRUST : (u - 1.5) ** 2 + (w - 4) ** 2 < 2 ? palette.r : u === 4 && w === 5 ? LEAF_DARK : palette.k,
    );
}

function nigiri(topping: ArtPaint): ArtGrid {
  return new ArtGrid(4, 5, 7).softBox(0, 0, 0, 4, 3, 7, 1, RICE).softBox(0, 2, 0, 4, 3, 7, 1, topping);
}

function maki(centre: Rgb): ArtGrid {
  return new ArtGrid(5, 4, 5).cylinder(2.5, 0, 2.5, 2.5, 4, (x, y, z) => {
    const far = Math.hypot(x - 2, z - 2);
    return far > 1.9 || y < 3 ? NORI : far < 0.8 ? centre : RICE;
  });
}

/** Wooden sushi board: four kinds of nigiri, three rolls, ginger and wasabi. */
function sushiBoard(): ArtGrid {
  const grid = new ArtGrid(22, 8, 16), tuna = rgb("#e0485a"), egg = rgb("#ffd257");
  grid.box(3, 0, 2, 2, 2, 12, tone(HONEY.colour, 0.8))
    .box(17, 0, 2, 2, 2, 12, tone(HONEY.colour, 0.8))
    .roundTop(0, 2, 0, 22, 1, 16, 1, wood(HONEY.colour, 5));
  const toppings: readonly ArtPaint[] = [
    (_x, _y, _z, _u, _v, w) => (w % 3 === 1 ? rgb("#ffd2bd") : SALMON), tuna, egg,
    (_x, _y, _z, u, _v, w) => (w < 2 ? RED : (u + w) % 3 === 0 ? CORAL.colour : rgb("#ffe5d8")),
  ];
  toppings.forEach((topping, i) => grid.add(nigiri(topping), 1 + i * 5, 3, 1));
  grid.box(11, 5, 4, 4, 3, 1, NORI);
  [SALMON, LEAF, egg].forEach((centre, i) => grid.add(maki(centre), 1 + i * 6, 3, 10));
  return grid.box(18, 3, 10, 3, 2, 2, LEAF).box(18, 3, 13, 3, 1, 2, rgb("#ffb7c4"));
}

/** A round bowl; what is in it lies two cubes below the rim. */
export function bowl(size: number, height: number, colour: Rgb, band: Rgb = PAPER): ArtGrid {
  const middle = size / 2;
  const grid = new ArtGrid(size, height, size)
    .cylinder(middle, 0, middle, middle * 0.62, 1, tone(colour, 0.78))
    .cylinder(middle, 1, middle, middle * 0.88, 1, tone(colour, 0.9));
  grid.cylinder(middle, 2, middle, middle, height - 2, (x, y, z) => (
    y === height - 1 ? tone(colour, 1.2) : y === height - 3 && (x + z) % 4 < 2 ? band : colour
  ));
  return grid.cylinder(middle, height - 1, middle, middle - 1, 1, null);
}
/** Noodles seen from above: broad light and dark waves. */
export const noodleWaves = (colour: Rgb): ArtPaint => (x, _y, z) => (
  tone(colour, (((z + Math.round(Math.sin(x * 0.8) * 1.3)) % 4) + 4) % 4 < 2 ? 1.12 : 0.84));
/** Half a boiled egg, its yolk up. */
function eggHalf(grid: ArtGrid, x: number, y: number, z: number): void {
  oval(grid, x + 3.5, y, z + 3, 3.5, 3, 1, EGG_WHITE);
  oval(grid, x + 3.5, y, z + 3, 2, 1.5, 1, YOLK);
}
/** Noodle soup with two egg halves, a pink fish cake, a sheet of seaweed and chopsticks. */
function ramenBowl(): ArtGrid {
  const size = 22, high = 10, grid = new ArtGrid(size + 3, 18, size), middle = size / 2, top = high - 1;
  grid.add(bowl(size, high, RED, CREAM_WHITE), 0, 0, 0).cylinder(middle, high - 2, middle, 10, 1, rgb("#d9853a"))
    .cylinder(middle, high - 2, middle, 8.4, 1, noodleWaves(rgb("#ffd985")));
  grid.box(4, top, 4, 7, 9, 1, NORI);
  eggHalf(grid, 3, top, 11);
  eggHalf(grid, 9, top, 13);
  // Fish cake: a white disc with a pink swirl.
  drawTop(grid, 12, top, 6, [".www.", "wppww", "wpwpw", "wwppw", ".www."], { w: PAPER, p: rgb("#ff7fa5") });
  for (const [x, z] of [[8, 7], [16, 12], [10, 10]] as const) grid.box(x, top, z, 2, 1, 2, LEAF);
  steam(grid, 13, high + 2, 5, 6);
  return chopsticks(grid, 15, high, 6);
}

/** Two chopsticks lying across a bowl or plate, toward the right. */
function chopsticks(grid: ArtGrid, x: number, y: number, z: number): ArtGrid {
  for (const offset of [0, 3]) {
    grid
      .bar(x, y, z + offset + 4, x + 9, y, z + offset, 1, tone(WALNUT.colour, 1.1))
      .box(x + 7, y, z + offset - 1, 3, 1, 1, CORAL.colour);
  }
  return grid;
}

/** Big slices of tomato and cucumber, seen from above. */
const TOMATO_SLICE = ["..rrrr..", ".rppppr.", "rpyppypr", "rppwwppr", "rppwwppr", "rpyppypr", ".rppppr.", "..rrrr.."] as const;
const CUCUMBER_SLICE = [".ddddd.", "dcccccd", "dccgccd", "dcgcgcd", "dccgccd", "dcccccd", ".ddddd."] as const;
const SLICE_COLOURS: Palette = {
  r: rgb("#d2281f"), p: rgb("#ff6f55"), y: rgb("#ffd36b"), w: rgb("#ffb39c"), d: rgb("#2f7d38"),
  c: rgb("#dff2b0"), g: rgb("#a9cf6c"),
};
/** A frilly lettuce leaf that hangs over the rim. */
function lettuceLeaf(grid: ArtGrid, x: number, y: number, z: number, wide: number, deep: number, colour: Rgb): void {
  grid.roundTop(x, y, z, wide, 2, deep, 3, (_x, _y, _z, u, _v, w) => {
    const edge = u === 0 || w === 0 || u === wide - 1 || w === deep - 1;
    return edge && (u + w) % 3 === 0 ? null : tone(colour, u === wide >> 1 ? 1.3 : edge ? 1.12 : 1);
  });
}
/** White salad bowl: lettuce over its rim, big slices of tomato and cucumber, a wooden fork and spoon stuck in at the back. */
function saladBowl(): ArtGrid {
  const grid = new ArtGrid(30, 22, 25), high = 9, light = rgb("#7fc94b"), cx = 14, cz = 13;
  oval(grid, cx, 0, cz, 7.5, 7, 1, tone(PAPER, 0.8));
  oval(grid, cx, 1, cz, 10, 9, 2, PAPER);
  oval(grid, cx, 3, cz, 12, 11, high - 3, (_x, y) => (y === 5 || y === 6 ? TEAL.colour : PAPER));
  for (const [x, z, wide, deep, colour] of [
    [1, 6, 10, 9, LEAF], [6, 2, 11, 9, light], [16, 4, 11, 9, LEAF], [17, 12, 10, 9, light],
    [2, 14, 10, 9, light], [9, 15, 11, 9, LEAF],
  ] as const) lettuceLeaf(grid, x, high, z, wide, deep, colour);
  drawTop(grid, 4, high + 2, 9, TOMATO_SLICE, SLICE_COLOURS);
  drawTop(grid, 15, high + 2, 13, TOMATO_SLICE, SLICE_COLOURS);
  drawTop(grid, 13, high + 2, 5, CUCUMBER_SLICE, SLICE_COLOURS);
  return saladFork(grid, 22, high, 2);
}
/** The handle and the four-pronged head of a wooden salad fork, standing up behind the leaves. */
function saladFork(grid: ArtGrid, x: number, y: number, z: number): ArtGrid {
  const timber = rgb("#8a4f26");
  return grid.box(x + 2, y, z, 2, 8, 2, timber).box(x, y + 7, z, 7, 2, 2, timber)
    .box(x, y + 9, z, 7, 4, 2, (_x, _y, _z, u) => (u % 3 === 2 ? null : timber));
}

/** Sandwich cut into two triangles, held by a stick with an olive. */
function sandwich(): ArtGrid {
  const grid = new ArtGrid(16, 14, 14).add(plate(14, MUSTARD.colour), 1, 0, 0), half = triangleSandwich();
  return grid.add(half, 0, 2, 1)
    .add(half, 7, 2, 5)
    .box(4, 11, 4, 1, 3, 1, HONEY.colour)
    .box(3, 11, 3, 2, 2, 2, LEAF_DARK)
    .box(13, 2, 2, 2, 2, 2, RED)
    .box(2, 2, 11, 3, 1, 2, CHEESE);
}

function triangleSandwich(): ArtGrid {
  const filling = [BREAD, BREAD, LEAF, RED, CHEESE, rgb("#ffb3a0"), LEAF, BREAD, BREAD];
  return new ArtGrid(9, 9, 7).shape(
    0,
    0,
    0,
    9,
    9,
    7,
    (u, v, t) => t >= 6 - u * 0.75 - (v === 2 || v === 6 ? 1 : 0),
    (_x, _y, _z, u, v) => {
      const layer = filling[v]!;
      return layer === BREAD ? (u === 8 ? CRUST : tone(CREAM_WHITE, v === 8 ? 1 : 0.95)) : layer;
    },
  );
}

const RICE_FACE = ["rrrrrr", "rkrrkr", "prkkrp", "rrrrrr"];
/** Lunch box: rice with a face, omelette, salmon, a little sausage octopus and broccoli. */
function bento(): ArtGrid {
  const grid = new ArtGrid(20, 7, 15);
  grid.roundTop(0, 0, 0, 20, 5, 15, 2, (_x, y) => (y === 4 ? tone(RED, 1.15) : INK))
    .roundTop(1, 2, 1, 18, 3, 13, 1, null)
    .roundTop(1, 1, 1, 18, 1, 13, 1, tone(RED, 0.8));
  grid.box(10, 2, 1, 1, 3, 13, RED).box(11, 2, 7, 8, 3, 1, RED);
  grid.softBox(2, 2, 4, 8, 4, 8, 1, RICE);
  drawTop(grid, 3, 5, 6, RICE_FACE, { r: RICE, k: INK, p: ROSE.colour });
  grid.box(2, 5, 4, 8, 1, 2, (x, _y, z) => (z === 4 || x % 2 === 0 ? NORI : null)).box(2, 2, 2, 8, 2, 2, LEAF);
  grid.softBox(12, 2, 2, 3, 4, 4, 1, (_x, _y, _z, _u, _v, w) => (w % 2 === 0 ? rgb("#ffd257") : YOLK))
    .softBox(15, 2, 2, 3, 4, 4, 1, (_x, _y, _z, _u, _v, w) => (w % 2 === 0 ? rgb("#ffd257") : YOLK));
  grid.box(12, 2, 9, 3, 2, 4, (_x, _y, _z, _u, _v, w) => (w % 2 === 0 ? SALMON : rgb("#ffd2bd")))
    .softBox(15, 3, 8, 3, 4, 3, 1, LEAF_DARK)
    .box(16, 2, 9, 1, 2, 1, LEAF);
  return grid.softBox(15, 2, 11, 3, 3, 3, 1, CORAL.colour).set(15, 4, 13, INK).set(17, 4, 13, INK);
}

/** Loose popcorn for a surface: soft white with a few buttery shadows. */
export const popped: ArtPaint = (x, y, z) => (((x >> 1) + (z >> 1) + y) % 4 === 0 ? rgb("#ffe08a") : rgb("#fff6dc"));
/** One puff of popcorn, four cubes wide: white, with butter in its shadow. */
export function puff(grid: ArtGrid, x: number, y: number, z: number, effect: ArtEffect = 0): void {
  grid.softBox(x, y, z, 5, 4, 5, 2, (_x, _y, _z, u, v) => (v === 0 || u === 4 ? rgb("#f7cf6b") : rgb("#fffaea")), effect);
}
/** Striped bucket, big puffs heaped over its edge. */
function popcornBucket(): ArtGrid {
  const grid = new ArtGrid(18, 22, 15),
    stripe: ArtPaint = (x, _y, z) => (Math.floor((x + (z > 12 || z < 2 ? 0 : z)) / 3) % 2 ? RED : PAPER);
  grid
    .roundTop(2, 0, 2, 14, 7, 11, 3, stripe)
    .roundTop(1, 7, 1, 16, 7, 13, 3, stripe)
    .roundTop(2, 13, 2, 14, 1, 11, 3, rgb("#f7cf6b"));
  for (const [x, y, z] of [
    [2, 13, 2], [7, 13, 1], [12, 13, 2], [1, 13, 7], [6, 13, 8], [12, 13, 8], [4, 16, 4], [9, 16, 4], [7, 18, 5],
  ] as const)
    puff(grid, x, y, z);
  return grid;
}

/** Bowl of crisps with a dip. */
function snackBowl(look = TEAL.colour): ArtGrid {
  const grid = new ArtGrid(19, 11, 15).add(bowl(14, 6, look, MUSTARD.colour), 0, 0, 0).cylinder(7, 4, 7, 6, 1, CRUST);
  const crisp = rgb("#ffcc55");
  const crisps: readonly [x: number, y: number, z: number, flat: boolean][] = [
    [2, 5, 4, true], [6, 5, 2, true], [9, 5, 5, false], [5, 5, 8, true], [8, 6, 8, true], [4, 7, 5, false], [7, 7, 4, true],
    [3, 5, 1, false],
  ];
  crisps.forEach(([x, y, z, flat], i) =>
    grid.softBox(x, y, z, 4, flat ? 1 : 4, flat ? 4 : 2, 1, tone(crisp, [1, 1.2, 0.92][i % 3]!)),
  );
  grid.add(bowl(7, 4, CORAL.colour), 12, 0, 8).cylinder(15.5, 2, 11.5, 2.5, 1, RED);
  return grid.softBox(15, 3, 9, 3, 3, 1, 0, crisp);
}

/** Basket with a cloth: a long loaf, a round one and rolls. */
function breadBasket(): ArtGrid {
  const grid = new ArtGrid(20, 13, 14),
    weave: ArtPaint = (x, y, z) => tone(HONEY.colour, (x + z + (y >> 1) * 2) % 4 < 2 ? 1.12 : 0.84);
  grid.roundTop(0, 0, 0, 20, 6, 14, 3, weave).roundTop(1, 4, 1, 18, 2, 12, 2, null).roundTop(1, 3, 1, 18, 1, 12, 2, PAPER);
  grid.box(8, 1, 13, 7, 5, 1, (x, y) => (((x >> 1) + (y >> 1)) % 2 === 0 ? CORAL.colour : PAPER));
  const crust: ArtPaint = (x, y, z) => ((x + z) % 4 === 0 && y > 6 ? CREAM_WHITE : CRUST);
  grid.bar(3, 5, 10, 15, 9, 3, 4, crust).ball(6, 7, 5, 4.4, 3.4, 4, (x, y) => (y > 8 && x % 3 === 0 ? CREAM_WHITE : BREAD));
  return grid.softBox(12, 4, 7, 6, 5, 5, 2, (_x, y) => (y > 7 ? tone(BREAD, 1.2) : BREAD)).box(14, 8, 8, 2, 1, 3, CREAM_WHITE);
}

/** Board with cheese, grapes, ham and crackers. */
function cheeseBoard(): ArtGrid {
  const grid = new ArtGrid(24, 8, 15),
    grape = PLUM.colour;
  grid.roundTop(0, 0, 0, 20, 2, 15, 3, wood(WALNUT.colour, 5)).box(19, 0, 5, 5, 2, 4, WALNUT.colour).box(21, 1, 6, 1, 1, 2, INK);
  grid.shape(
    2,
    2,
    2,
    9,
    4,
    6,
    (u, _v, t) => t >= 5 - u * 0.7,
    (x, y, z) => ((x + y * 2 + z * 3) % 9 === 0 ? tone(CHEESE, 0.82) : CHEESE),
  );
  grid
    .cylinder(5, 2, 11, 2.9, 2, (_x, y) => (y === 3 ? PAPER : tone(PAPER, 0.9)))
    .shape(5, 2, 11, 3, 2, 3, (u, _v, t) => t > u * 0.4 && t < u * 2 + 1, rgb("#ffe9a8"));
  const bunch: readonly [x: number, y: number, z: number][] = [
    [13, 2, 2], [15, 2, 2], [17, 2, 3], [14, 2, 4], [16, 2, 5], [14, 4, 3], [16, 4, 3], [15, 2, 6],
  ];
  bunch.forEach(([x, y, z], i) =>
    grid.box(x, y, z, 2, 2, 2, (_x, _y, _z, u, v) => tone(grape, u === 0 && v === 1 ? 1.4 : i % 2 === 0 ? 1.05 : 0.9)),
  );
  grid.box(15, 6, 3, 1, 2, 1, LEAF_DARK);
  for (let i = 0; i < 3; i += 1)
    grid.cylinder(10.5 + i * 2.6, 2 + i, 11, 2.4, 1, (x, _y, z) => ((x + z) % 3 === 0 ? CRUST : BREAD));
  return grid.box(17, 2, 9, 2, 1, 4, SALMON).box(9, 2, 8, 1, 1, 1, tone(GLASS, 0.8));
}

/** Half a watermelon and two slices on a board. */
function watermelon(): ArtGrid {
  const grid = new ArtGrid(22, 9, 18),
    flesh = rgb("#ff5f66"),
    pale = rgb("#f1ffd6"),
    rind = rgb("#5fb257"),
    stripe = rgb("#2f7d44");
  grid
    .roundTop(0, 0, 0, 22, 1, 18, 2, wood(OAK.colour, 5))
    .ball(11, 7.4, 6.5, 7.4, 6.5, 6.5, (x) => (x % 4 < 2 ? rind : stripe))
    .box(0, 8, 0, 22, 1, 18, null);
  grid.cylinder(11, 7, 6.5, 6.4, 1, (x, _y, z) => {
    const far = Math.hypot(x + 0.5 - 11, z + 0.5 - 6.5);
    return far > 5.6 ? pale : (x * 2 + z * 3) % 9 === 0 ? INK : flesh;
  });
  for (const x of [1, 12]) {
    grid.shape(
      x,
      1,
      15,
      9,
      6,
      2,
      (u, v) => Math.abs(u - 4) <= 4.4 - v * 0.75,
      (_x, _y, _z, u, v) => (v === 0 ? stripe : v === 1 ? pale : (u + v) % 4 === 0 ? INK : flesh),
    );
  }
  return grid.box(9, 8, 6, 1, 1, 1, INK);
}

/** One large round fruit with a broad light spot, a stem and a leaf. */
function largeFruit(grid: ArtGrid, x: number, y: number, z: number, colour: Rgb): void {
  const cx = x + 6, cz = z + 5.5;
  const skin: ArtPaint = (_x, _y, _z, u, _v, w) => tone(colour, u > 2 && u < 6 && w > 1 && w < 5 ? 1.35 : 1);
  oval(grid, cx, y, cz, 5, 4.5, 2, tone(colour, 0.85));
  oval(grid, cx, y + 2, cz, 6, 5.5, 5, skin);
  oval(grid, cx, y + 7, cz, 5, 4.5, 1, skin);
  grid.box(x + 5, y + 8, z + 5, 1, 3, 1, rgb("#5b3a1c")).box(x + 6, y + 10, z + 5, 4, 1, 2, rgb("#2f8a3a"));
}
/** Three bananas that fan out from one stem: far end and bend of each, seen from above. */
const BANANAS = [
  { end: [22, 4], bend: [12, 9] }, { end: [21, 11], bend: [9, 15] }, { end: [13, 17], bend: [2, 15] },
] as const;
const BANANA_STEM = 3, BANANA_STEPS = 40;
/** The bunch: thick curved fingers with a dark edge around each, brown at their tips and at the shared stem. */
function bananaBunch(): ArtGrid {
  const grid = new ArtGrid(25, 4, 20), ripe = rgb("#ffd52e"), edge = rgb("#b87a0c"), brown = rgb("#5b3a1c");
  for (const { end, bend } of BANANAS) for (const isEdge of [true, false]) for (let i = 0; i <= BANANA_STEPS; i += 1) {
    const q = i / BANANA_STEPS, isTip = q > 0.9 || q < 0.12;
    const along = (axis: 0 | 1) => BANANA_STEM * (1 - q) ** 2 + 2 * bend[axis] * q * (1 - q) + end[axis] * q * q;
    grid.cylinder(along(0), 0, along(1), (isEdge ? 3 : 2) * (isTip ? 0.6 : 1), 4, isEdge ? edge : isTip ? brown : ripe);
  }
  return grid;
}
/** Plain white bowl with a red apple and an orange behind one curved bunch of bananas. */
function fruitBowl(): ArtGrid {
  const grid = new ArtGrid(30, 19, 26), high = 8, cx = 15, cz = 13;
  oval(grid, cx, 0, cz, 9, 8, 1, tone(PAPER, 0.8));
  oval(grid, cx, 1, cz, 12, 10.5, 2, PAPER);
  oval(grid, cx, 3, cz, 15, 13, high - 3, PAPER);
  oval(grid, cx, high - 1, cz, 13.5, 11.5, 1, tone(PAPER, 0.7));
  largeFruit(grid, 3, high, 1, rgb("#d9261f"));
  largeFruit(grid, 15, high, 1, rgb("#ff8a14"));
  return grid.add(bananaBunch(), 4, high, 7);
}

/** Three big steamed buns with a red dot in a round bamboo basket. */
function dimSum(): ArtGrid {
  const size = 24,
    high = 8,
    middle = size / 2,
    grid = new ArtGrid(size, 20, size),
    bamboo = rgb("#e3bb78");
  grid
    .cylinder(middle, 0, middle, middle, high, (_x, y) =>
      y === 3 || y === 0 ? tone(bamboo, 0.7) : y === high - 1 ? tone(bamboo, 1.15) : bamboo,
    )
    .cylinder(middle, high - 2, middle, middle - 1.6, 2, null)
    .cylinder(middle, high - 3, middle, middle - 1.6, 1, tone(bamboo, 0.6));
  for (const [x, z] of [
    [2, 4], [12, 4], [7, 12],
  ] as const) {
    grid
      .roundTop(x, high - 2, z, 10, 3, 8, 3, RICE)
      .roundTop(x + 1, high + 1, z + 1, 8, 1, 6, 2.6, RICE)
      .roundTop(x + 2, high + 2, z + 2, 6, 1, 4, 2, tone(RICE, 1.05))
      .box(x + 4, high + 2, z + 3, 2, 1, 2, RED);
  }
  steam(grid, 9, high + 5, 6, 7);
  steam(grid, 15, high + 5, 6, 6);
  return grid;
}

/** Curly noodles from above: broad yellow strands with dark gaps, a few bits of spring onion and carrot. */
const CURLY_NOODLES = [
  "....yyyyyyyy....",
  "..yyddddddddyy..",
  ".yddyyyyyyyyddy.",
  "yydyyddddddyydyy",
  "ydyydyyyyyydyydy",
  "ydygdyoodyydyydy",
  "ydyydyyyyyydgydy",
  "yydyyddddddyydyy",
  ".yddyyyyyyyyddy.",
  "..yyddddddddyy..",
  "....yyyyyyyy....",
] as const;
/** Cup of instant noodles: red cup, curly noodles in it, the paper lid peeled half open at the back, a fork on the rim. */
function noodleCup(): ArtGrid {
  const grid = new ArtGrid(25, 30, 17), cx = 11, cz = 8.5, high = 19;
  oval(grid, cx, 0, cz, 7.5, 5.5, 6, RED);
  oval(grid, cx, 6, cz, 9, 6.5, 11, (_x, y) => (y > 7 && y < 14 ? PAPER : RED));
  oval(grid, cx, 17, cz, 10.5, 8, 2, PAPER);
  drawTop(grid, 3, high - 1, 3, CURLY_NOODLES, {
    y: rgb("#ffd75a"), d: rgb("#c27a1c"), g: rgb("#3f9a3f"), o: rgb("#ff7a2e"),
  });
  decal(grid, 6, 9, ["y..yy..yy.", ".yy..yy..y", "..........", "y..yy..yy."], { y: rgb("#f0a000") });
  // The lid is still fixed at the back and curls up there: silver inside, a red rim.
  grid.shape(3, high, 1, 16, 9, 1, (u, v) => Math.hypot(u - 7.5, v * 0.95) < 8.4, (_x, _y, _z, u, v) => (
    Math.hypot(u - 7.5, v * 0.95) > 6.8 ? RED : rgb("#e4ebf3")));
  return plasticFork(grid, 16, high, 7);
}
/** A white fork that leans out over the right rim. */
function plasticFork(grid: ArtGrid, x: number, y: number, z: number): ArtGrid {
  const white = rgb("#f7f9ff");
  return grid.bar(x, y, z + 1, x + 6, y + 9, z + 1, 2, white);
}

type Food = { model: string; en: string; th: string; search: readonly string[]; size: ArtModelDef["size"]; build: () => ArtGrid };
const FOODS: readonly Food[] = [
  {
    model: "food-toast",
    en: "Toast with egg",
    th: "ขนมปังปิ้งไข่ดาว",
    search: ["breakfast", "อาหารเช้า"],
    size: [24, 6, 21],
    build: toastPlate,
  },
  { model: "food-burger", en: "Burger", th: "เบอร์เกอร์", search: ["lunch", "fast food"], size: [22, 19, 15], build: burger },
  {
    model: "food-fries",
    en: "Chips",
    th: "เฟรนช์ฟรายส์",
    search: ["french fries", "มันฝรั่งทอด"],
    size: [11, 15, 8],
    build: fries,
  },
  { model: "food-pizza", en: "Pizza", th: "พิซซ่า", search: ["party", "lunch"], size: [23, 4, 20], build: pizza },
  {
    model: "food-sushi",
    en: "Sushi board",
    th: "ซูชิ",
    search: ["japanese", "อาหารญี่ปุ่น"],
    size: [22, 8, 16],
    build: sushiBoard,
  },
  {
    model: "food-ramen",
    en: "Ramen bowl",
    th: "ราเมน",
    search: ["noodles", "soup", "ก๋วยเตี๋ยว", "บะหมี่"],
    size: [25, 18, 22],
    build: ramenBowl,
  },
  {
    model: "food-salad",
    en: "Salad bowl",
    th: "สลัดผัก",
    search: ["healthy", "vegetables", "ผักสด"],
    size: [30, 22, 25],
    build: saladBowl,
  },
  { model: "food-sandwich", en: "Sandwich", th: "แซนด์วิช", search: ["lunch", "breakfast"], size: [16, 14, 14], build: sandwich },
  {
    model: "food-bento",
    en: "Lunch box",
    th: "ข้าวกล่องญี่ปุ่น",
    search: ["bento", "japanese", "เบนโตะ"],
    size: [20, 7, 15],
    build: bento,
  },
  {
    model: "food-dim-sum",
    en: "Steamed buns",
    th: "ติ่มซำ",
    search: ["dim sum", "bao", "ซาลาเปา", "ขนมจีบ"],
    size: [24, 20, 24],
    build: dimSum,
  },
  {
    model: "food-noodle-cup",
    en: "Cup noodles",
    th: "บะหมี่ถ้วย",
    search: ["instant noodles", "บะหมี่กึ่งสำเร็จรูป"],
    size: [25, 30, 17],
    build: noodleCup,
  },
  {
    model: "food-popcorn",
    en: "Popcorn",
    th: "ป๊อปคอร์น",
    search: ["film", "cinema", "ข้าวโพดคั่ว"],
    size: [18, 22, 15],
    build: popcornBucket,
  },
  {
    model: "food-snack-bowl",
    en: "Bowl of crisps",
    th: "ชามขนมขบเคี้ยว",
    search: ["snacks", "chips", "มันฝรั่งทอดกรอบ"],
    size: [19, 11, 15],
    build: snackBowl,
  },
  {
    model: "food-bread-basket",
    en: "Bread basket",
    th: "ตะกร้าขนมปัง",
    search: ["bakery", "baguette"],
    size: [20, 13, 14],
    build: breadBasket,
  },
  {
    model: "food-cheese-board",
    en: "Cheese board",
    th: "ถาดชีสและองุ่น",
    search: ["party", "grapes", "ชีส"],
    size: [24, 8, 15],
    build: cheeseBoard,
  },
  {
    model: "food-watermelon",
    en: "Watermelon",
    th: "แตงโม",
    search: ["fruit", "summer", "ผลไม้"],
    size: [22, 9, 18],
    build: watermelon,
  },
  {
    model: "food-fruit-bowl",
    en: "Fruit bowl",
    th: "ชามผลไม้",
    search: ["fruit", "banana", "ผลไม้", "กล้วย"],
    size: [30, 19, 26],
    build: fruitBowl,
  },
];
export const KITCHEN_MEAL_MODELS: readonly ArtModelDef[] = FOODS.map((food) => single({
  category: "food", small: true, model: food.model, name: { en: food.en, th: food.th }, search: ["food", "อาหาร", ...food.search],
  size: food.size, build: () => food.build(),
})
);
