import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL,
  CREAM,
  DARKWOOD,
  HONEY,
  INK,
  LAMP_LIGHT,
  METAL,
  MUSTARD,
  NAVY,
  OAK,
  PAPER,
  PLUM,
  ROSE,
  TEAL,
  WALNUT,
  WHITEWOOD,
  rgb,
  tone,
  wood,
} from "../materials.js";
import {
  BRASS,
  BUTTER,
  CHALK,
  CRUST,
  GLASS,
  KITCHENS,
  LEAF,
  MINT,
  PEARL,
  RED,
  SKY,
  STEEL,
  STEEL_DARK,
  TOMATO,
  ORANGE_AND_BUBBLES,
  ORANGE_COLOURS,
  bottle,
  coolingGrid,
  drawFront,
  drawSide,
  enamel,
  framed,
  grooved,
  oval,
  roofPicture,
  shaded,
  stripes,
  wheel,
  type ColourFinish,
  type KitchenFinish,
} from "./kitchenParts.js";
import {
  BLUEBERRY_CAKE, CHOCOLATE_CAKE, PANDAN_CAKE, STRAWBERRY_CAKE, cakeSlice, croissant, cupcake, donut, macaron, wholeCake,
} from "./kitchenSweets.js";
import { RUN_DEPTH, RUN_TOP, worktop } from "./kitchenRun.js";
import { beerMug } from "./kitchenDrinks.js";
import { puff } from "./kitchenMeals.js";

// The café: counters, showcases and machines that sell something.

// ---------- counters

const FRONT_Z = RUN_DEPTH - 3;
/** Guests see boards, a colour band and a brass foot rail; behind it the staff find shelves. */
function cafeCounter(width: number, look: KitchenFinish): ArtGrid {
  const grid = new ArtGrid(width, RUN_TOP, RUN_DEPTH);
  grid.box(0, 0, 3, width, 3, FRONT_Z - 3, tone(look.colour, 0.45)).box(0, 3, 1, width, 27, FRONT_Z, grooved(look.front, 8));
  grid.box(0, 25, FRONT_Z + 1, width, 5, 1, (x) => (
    Math.floor(x / 4) % 2 === 0 ? PAPER : look.id === CREAM.id ? CORAL.colour : tone(look.colour, 0.85)
  ));
  grid.box(0, 3, FRONT_Z + 1, width, 3, 1, shaded(look.front, 0.8));
  for (const x of [0, width - 1]) grid.box(x, 3, 1, 1, 27, FRONT_Z, framed(FRONT_Z, 27, look.front, 3, "side"));
  footRail(grid, width);
  cupPlaque(grid, width / 2 - 11, look);
  staffShelves(grid, width, look);
  return grid.add(worktop(width, look.worktop), 0, RUN_TOP - 3, 0);
}

function footRail(grid: ArtGrid, width: number): void {
  grid.box(0, 7, FRONT_Z + 2, width, 2, 1, (_x, _y, _z, _u, v) => tone(BRASS, v === 1 ? 1.2 : 0.8));
  for (let x = 6; x < width; x += 16) grid.box(x, 7, FRONT_Z + 1, 2, 2, 1, tone(BRASS, 0.7));
}

/** An oval plaque with a steaming cup. */
function cupPlaque(grid: ArtGrid, x: number, look: KitchenFinish): void {
  drawFront(grid, x, 10, FRONT_Z + 1, [
    "....pppppppppppppp....",
    "..ppkkkkkwkkwkkkkkpp..",
    ".pkkkkkkkkwkkwkkkkkkp.",
    "pkkkkkkwwwwwwwwkkkkkkp",
    "pkkkkkkwwwwwwwwwwkkkkp",
    "pkkkkkkwwwwwwwwkwkkkkp",
    ".pkkkkkkwwwwwwwwkkkkp.",
    "..ppkkkwwwwwwwwkkkpp..",
    "....pppppppppppppp....",
  ], { p: BRASS, k: tone(look.colour, 0.55), w: PAPER });
}

/** Shelves in the back, filled with cups and boxes. */
function staffShelves(grid: ArtGrid, width: number, look: KitchenFinish): void {
  grid.box(3, 5, 1, width - 6, 22, 7, null)
    .box(3, 5, 8, width - 6, 22, 1, tone(look.colour, 0.5))
    .box(3, 15, 1, width - 6, 2, 7, shaded(look.front, 1.05));
  const colours = [CORAL.colour, PAPER, TEAL.colour, MUSTARD.colour];
  for (let i = 0; i * 7 < width - 14; i += 1) {
    grid.box(5 + i * 7, 17, 2, 5, 4 + (i % 3), 4, colours[i % 4]!);
    grid.box(5 + i * 7, 5, 2, 6, 5 + ((i * 2) % 4), 4, (_x, _y, _z, _u, v) => (v === 2 ? PAPER : colours[(i + 2) % 4]!));
  }
}

/** Ends a counter: guests can stand in front of it and beside it, its corner is round. */
function cafeCorner(look: KitchenFinish): ArtGrid {
  const size = RUN_DEPTH,
    radius = 21,
    grid = new ArtGrid(size, RUN_TOP, size);
  const rounded = (reach: number) => (u: number, _v: number, t: number) => {
    const du = Math.max(0, u - (reach - radius)),
      dt = Math.max(0, t - (reach - radius));
    return u < reach && t < reach && du * du + dt * dt < radius * radius;
  };
  const around = (x: number, z: number) => (x > z ? size + (size - z) : x);
  const band: ArtPaint = (x, _y, z) =>
    Math.floor(around(x, z) / 4) % 2 === 0 ? PAPER : look.id === CREAM.id ? CORAL.colour : tone(look.colour, 0.85);
  const boards = grooved(look.front, 8);
  const front: ArtPaint = (x, y, z, u, v, w) =>
    v > 21 ? null : v < 3 ? null : typeof boards === "function" ? boards(x, y, z, around(u, w), v, w) : boards;
  grid
    .shape(0, 0, 0, size, 3, size, rounded(size - 4), tone(look.colour, 0.45))
    .shape(0, 3, 0, size, 27, size, rounded(size - 1), shaded(look.front, 0.8));
  grid.shape(0, 3, 0, size, 27, size, rounded(size - 1), front).shape(0, 25, 0, size, 5, size, rounded(size - 1), band);
  grid.shape(
    0,
    7,
    0,
    size,
    2,
    size,
    (u, v, t) => rounded(size)(u, v, t) && !rounded(size - 1)(u, v, t),
    (_x, _y, _z, _u, v) => tone(BRASS, v === 1 ? 1.2 : 0.8),
  );
  return grid
    .shape(0, RUN_TOP - 3, 0, size, 3, size, rounded(size), look.worktop)
    .shape(0, RUN_TOP - 3, 0, size, 1, size, rounded(size), shaded(look.worktop, 0.8));
}

const CASE_FLOOR = 17, CASE_SHELF = 32, CASE_HEIGHT = 47, SHELF_DEPTH = 12;
/** Glass showcase: its front slants back, so one looks down on both lit shelves full of cakes. */
function pastryCase(look: KitchenFinish): ArtGrid {
  const width = 64,
    grid = new ArtGrid(width, CASE_HEIGHT, RUN_DEPTH),
    lit: Rgb = rgb("#fff1cd");
  grid
    .box(0, 0, 3, width, 3, FRONT_Z - 3, tone(look.colour, 0.45))
    .box(0, 3, 1, width, CASE_FLOOR - 3, 22, grooved(look.front, 8))
    .box(0, CASE_FLOOR - 2, 0, width, 3, RUN_DEPTH, (_x, _y, _z, _u, v) => (v === 2 ? PAPER : tone(BRASS, v === 1 ? 1.15 : 0.8)));
  drawFront(
    grid,
    26,
    5,
    22,
    ["..pp...pp..", ".pyyp.pyyp.", ".pyyypyyyp.", "..pyyyyyp..", "...pyyyp...", "....pyp....", ".....p....."],
    { p: PAPER, y: look.id === CORAL.id ? MUSTARD.colour : CORAL.colour },
  );
  grid
    .box(1, CASE_FLOOR + 1, 1, width - 2, 28, 1, lit, ART_EFFECT.glow)
    .box(1, CASE_FLOOR + 1, 0, width - 2, 28, 1, (_x, _y, _z, u, v) => (u % 31 < 2 ? BRASS : (u + v) % 23 < 3 ? PAPER : GLASS));
  grid
    .box(1, CASE_SHELF - 1, 2, width - 2, 1, SHELF_DEPTH - 1, PAPER)
    .box(1, CASE_SHELF - 1, SHELF_DEPTH + 1, width - 2, 1, 1, BRASS);
  // The slanting side panes and the brass edge they end in.
  const slant = (v: number) => 22 - Math.round(v * 0.46);
  for (const x of [0, width - 1]) {
    grid.shape(
      x,
      CASE_FLOOR + 1,
      0,
      1,
      28,
      RUN_DEPTH,
      (_u, v, t) => t <= slant(v),
      (_x, y, z) => (z >= slant(y - CASE_FLOOR - 1) - 1 ? BRASS : (y + z) % 13 < 3 ? PAPER : GLASS),
    );
  }
  grid
    .box(0, CASE_HEIGHT - 3, 0, width, 3, 10, look.worktop)
    .box(0, CASE_HEIGHT - 3, 10, width, 2, 1, (_x, _y, _z, _u, v) => tone(BRASS, v === 1 ? 1.2 : 0.85));
  fillPastryCase(grid);
  return grid;
}

function fillPastryCase(grid: ArtGrid): void {
  const lower = CASE_FLOOR + 1,
    front = 13;
  grid
    .add(wholeCake(STRAWBERRY_CAKE), 2, lower, 10)
    .add(donut(rgb("#ff9dba")), 17, lower, front)
    .add(donut(rgb("#7a4632")), 25, lower, front);
  grid.add(wholeCake(CHOCOLATE_CAKE), 35, lower, 10).add(cupcake(rgb("#fff3dc"), CORAL.colour), 49, lower, front);
  grid
    .add(cakeSlice(PANDAN_CAKE), 2, CASE_SHELF, 4)
    .add(cakeSlice(BLUEBERRY_CAKE), 15, CASE_SHELF, 4)
    .add(croissant(), 29, CASE_SHELF, 3);
  const macarons = [rgb("#ff9dba"), MUSTARD.colour, rgb("#9fdcc0")];
  macarons.forEach((colour, i) =>
    grid.add(macaron(colour), 46 + i * 5, CASE_SHELF, 7).add(macaron(macarons[(i + 1) % 3]!), 46 + i * 5, CASE_SHELF, 2),
  );
  grid.add(macaron(SKY.colour), 57, lower, 16).add(macaron(CORAL.colour), 57, lower, 10);
  for (const x of [6, 22, 39, 51]) {
    grid.box(x, CASE_FLOOR, 23, 5, 4, 1, (_x, _y, _z, u, v) => (v === 1 && u > 0 && u < 4 ? CORAL.colour : PAPER));
  }
}

// ---------- bar

const BAR_TOP = 36;
type BarLook = ColourFinish & { seatColour: Rgb };
const barLook = (base: ColourFinish, seatColour: Rgb): BarLook => ({ ...base, seatColour });
const BARS: readonly BarLook[] = [
  barLook(WALNUT, TEAL.colour), barLook(HONEY, CORAL.colour), barLook(DARKWOOD, PLUM.colour), barLook(OAK, NAVY.colour),
  barLook(WHITEWOOD, ROSE.colour),
];
/** Padded bar with taps for three beers and glasses waiting beside them. */
function barCounter(look: BarLook): ArtGrid {
  const width = 72,
    grid = new ArtGrid(width, 60, 26),
    front = 21;
  grid.box(0, 0, 3, width, 3, front - 3, INK).box(0, 3, 1, width, BAR_TOP - 6, front, wood(look.colour, 40, "y"));
  for (const x of [0, width - 1]) grid.box(x, 3, 1, 1, BAR_TOP - 6, front, framed(front, BAR_TOP - 6, look.colour, 3, "side"));
  for (let i = 0; i < 4; i += 1) {
    grid.softBox(2 + i * 17, 8, front - 1, 17, 22, 4, 1, (_x, _y, _z, u, v) => paddedPanel(look.seatColour, u, v));
  }
  grid
    .box(0, 3, front + 1, width, 2, 1, tone(look.colour, 0.75))
    .box(0, 5, front + 3, width, 2, 1, (_x, _y, _z, _u, v) => tone(BRASS, v ? 1.2 : 0.8));
  for (const x of [8, 35, 62]) grid.box(x, 5, front + 1, 2, 2, 2, tone(BRASS, 0.75));
  grid
    .box(4, 6, 1, width - 8, 22, 6, null)
    .box(4, 6, 7, width - 8, 22, 1, tone(look.colour, 0.5))
    .box(4, 16, 1, width - 8, 2, 6, look.colour);
  for (let i = 0; i < 9; i += 1) {
    grid
      .add(bottle(BOTTLES[i % BOTTLES.length]!, PAPER, 10), 6 + i * 7, 18, 2)
      .box(6 + i * 7, 6, 2, 5, 6, 4, i % 2 === 0 ? GLASS : MUSTARD.colour);
  }
  grid.box(0, BAR_TOP - 3, 0, width, 3, 26, wood(tone(look.colour, 0.92), 7)).box(0, BAR_TOP - 2, 25, width, 1, 1, BRASS);
  beerTaps(grid, 5, BAR_TOP, 2);
  // A full beer waits for its guest; two clean glasses and a menu beside it.
  grid.add(beerMug(), 39, BAR_TOP, 10);
  for (const x of [38, 46]) grid.roundTop(x, BAR_TOP, 2, 6, 8, 5, 1, (_x, y) => (y > BAR_TOP + 5 ? PAPER : GLASS));
  return grid.box(60, BAR_TOP, 6, 9, 1, 12, (_x, _y, _z, u, _v, w) => (
    u === 0 || w === 0 || u === 8 || w === 11 ? CORAL.colour : w % 3 === 1 && u > 1 && u < 7 ? INK : PAPER));
}
const BOTTLES = [rgb("#4f9a62"), rgb("#c9702f"), rgb("#6f8fe0"), rgb("#b43d4a"), rgb("#e8c04a"), rgb("#7fc8bd")];
/** Leather with buttons in a diamond pattern. */
function paddedPanel(colour: Rgb, u: number, v: number): Rgb {
  if (u === 0 || u === 16 || v === 0 || v === 21) return tone(colour, 0.7);
  const across = (u + v) % 8, down = (u - v + 32) % 8;
  if (across === 0 && down === 0) return BRASS;
  return across === 0 || down === 0 ? tone(colour, 0.8) : across < 3 && down > 4 ? tone(colour, 1.18) : colour;
}

/** A brass bridge with three beer taps: each has a tall coloured handle and a spout over the drip tray. */
function beerTaps(grid: ArtGrid, x: number, y: number, z: number): void {
  const brass: ArtPaint = (_x, _y, _z, _u, v) => tone(BRASS, v > 3 ? 1.3 : 1);
  for (const post of [3, 22]) grid.box(x + post, y, z + 1, 4, 8, 4, tone(BRASS, 0.9));
  grid.softBox(x, y + 7, z, 29, 6, 6, 1, brass).box(x + 1, y, z + 8, 27, 1, 8, (px) => (px % 3 === 0 ? INK : STEEL_DARK));
  [rgb("#d92b20"), rgb("#f5ab00"), rgb("#2f8f5f")].forEach((colour, i) => {
    const left = x + 2 + i * 10;
    grid.box(left + 1, y + 6, z + 6, 3, 3, 4, STEEL).box(left + 1, y + 3, z + 8, 3, 4, 2, STEEL)
      .softBox(left, y + 13, z + 1, 5, 11, 4, 1, (_x, _y, _z, _u, v) => (v > 3 && v < 7 ? PAPER : colour));
  });
}

function barShelf(look: BarLook): ArtGrid {
  const width = 72;
  const height = 80;
  const depth = 15;
  const top = 69;
  const bay = 32;
  const grid = new ArtGrid(width, height, depth);
  const side = wood(look.colour, 40, "y");
  grid.box(0, 0, 0, width, top - 3, 2, side).box(0, 0, 0, width, 26, 13, side);
  for (let i = 0; i < 4; i += 1) {
    grid.box(i * 18, 2, 0, 18, 24, 1, framed(18, 24, side)).box(i * 18, 28, 0, 18, 37, 1, framed(18, 37, side));
  }
  grid.box(0, 26, 0, width, 2, depth, wood(tone(look.colour, 1.1), 8));
  for (const x of [0, 35, width - 3]) grid.box(x, 26, 0, 3, top - 29, 10, side);
  for (let i = 0; i < 4; i += 1) {
    grid.box(i * 18, 3, 13, 18, 22, 1, framed(18, 22, side)).box(i * 18 + (i % 2 === 0 ? 14 : 2), 15, 14, 2, 2, 1, BRASS);
  }
  for (const x of [3, 38])
    for (const y of [28, 41, 54]) {
      grid.box(
        x,
        y,
        2,
        bay - (x === 3 ? 0 : 1),
        12,
        1,
        (_x, py) => (py - y > 8 ? rgb("#ffd98c") : rgb("#fff0c0")),
        ART_EFFECT.glow,
      );
      if (y > 28) grid.box(x, y - 1, 2, bay - (x === 3 ? 0 : 1), 1, 8, tone(look.colour, 1.2));
    }
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 12; i += 1) {
      const x = 4 + i * 5 + (i > 5 ? 5 : 0),
        y = 28 + row * 13,
        kind = (i * 3 + row * 5) % 7;
      if (kind === 6) {
        grid.roundTop(x, y, 5, 4, 5, 4, 1, GLASS);
      } else {
        grid.add(
          bottle(
            BOTTLES[(i + row * 2) % BOTTLES.length]!,
            [PAPER, MUSTARD.colour, CREAM.colour][(i + row) % 3]!,
            10 + (kind % 3),
            kind % 2 === 0 ? BRASS : INK,
          ),
          x,
          y,
          5,
        );
      }
    }
  }
  grid
    .box(0, top - 3, 0, width, 3, 9, wood(tone(look.colour, 1.06), 9))
    .box(0, top - 3, 9, width, 2, 1, (_x, _y, _z, _u, v) => tone(BRASS, v === 1 ? 1.2 : 0.8));
  return grid.add(smallBarrel(), 5, top, 0).add(trailingPlant(look.seatColour), 53, top - 4, 0);
}

function smallBarrel(): ArtGrid {
  return new ArtGrid(18, 10, 9).shape(
    0,
    0,
    0,
    18,
    10,
    9,
    (_u, v, t) => (v - 4.5) ** 2 + (t - 4) ** 2 < 24,
    (x, _y, z) =>
      x === 3 || x === 14
        ? METAL
        : x === 0 || x === 17
          ? tone(HONEY.colour, 0.8)
          : z % 3 === 0
            ? tone(HONEY.colour, 0.85)
            : HONEY.colour,
  );
}

/** A pot whose shoots hang down over the edge of a shelf. */
function trailingPlant(pot: Rgb): ArtGrid {
  const grid = new ArtGrid(16, 15, 12);
  const leaves: ArtPaint = (x, y, z) => [LEAF, tone(LEAF, 0.8), tone(LEAF, 1.2)][((x >> 1) * 2 + (y >> 1) + (z >> 1) * 2) % 3]!;
  grid
    .cylinder(8, 4, 5, 3.6, 5, (_x, y) => (y === 8 ? tone(pot, 1.2) : pot))
    .ball(8, 11, 4.6, 5, 3.6, 4.4, leaves)
    .box(0, 8, 5, 5, 3, 4, leaves)
    .box(11, 8, 5, 5, 3, 4, leaves);
  // Two shoots of different length fall over the front.
  return grid
    .box(1, 1, 9, 3, 9, 2, leaves)
    .box(0, 0, 9, 2, 3, 2, leaves)
    .box(12, 5, 9, 3, 5, 2, leaves)
    .box(14, 3, 9, 2, 3, 2, leaves);
}

// ---------- signs and money

const MENU_DRAWING = [
  "....w..w......",
  "...w..w.......",
  "....w..w......",
  "..wwwwwwww....",
  "..wcccccc.ww..",
  "..wcccccc..w..",
  "..wcccccc.ww..",
  "...wwwwww.....",
  ".wwwwwwwwwww..",
  "..............",
  ".yyyyy....pp..",
  "..............",
  ".wwwwwww..pp..",
  "..............",
  ".tttt.....pp..",
];
/** Chalk board on a wooden easel: a steaming cup and three prices. */
function menuEasel(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(26, 50, 18), leg = tone(look.colour, 0.85);
  grid.bar(4, 0, 17, 9, 47, 6, 2, leg)
    .bar(22, 0, 17, 17, 47, 6, 2, leg)
    .bar(13, 0, 1, 13, 46, 5, 2, tone(leg, 0.85))
    .box(6, 47, 4, 14, 3, 4, look.colour);
  // The board leans back: one step per five cubes.
  for (let y = 0; y < 32; y += 1) {
    const z = 13 - Math.floor(y / 5);
    grid.box(1, 13 + y, z, 24, 1, 2, (_x, _y, _z, u) => (u < 2 || u > 21 || y < 2 || y > 29 ? look.colour : CHALK));
    const row = MENU_DRAWING[14 - Math.floor((y - 5) * 0.62)];
    if (y >= 5 && row) {
      for (let u = 0; u < row.length; u += 1) {
        const chalk = CHALKS[row[u]!];
        if (chalk !== undefined) grid.set(6 + u, 13 + y, z + 1, chalk);
      }
    }
  }
  return grid.box(0, 11, 13, 26, 2, 5, look.colour).box(6, 13, 15, 3, 1, 1, PAPER).box(11, 13, 15, 3, 1, 1, ROSE.colour);
}
const CHALKS: Readonly<Record<string, Rgb>> = {
  w: PAPER,
  c: rgb("#c98a5c"),
  y: MUSTARD.colour,
  p: rgb("#ff9dba"),
  t: rgb("#8fe0cc"),
};

/** Old till: a wide body with big round keys and a price window; its money drawer stands open with notes and coins. */
function till(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(32, 30, 30), body = 18, dark = tone(look.colour, 0.75);
  grid.box(0, 0, 0, 32, 8, body, dark).box(0, 7, 0, 32, 1, body, tone(look.colour, 1.1));
  for (let step = 0; step < 7; step += 1) grid.box(2, 8 + step, 0, 28, 1, body - 1 - step * 1.5, look.colour);
  const keys = [PAPER, MUSTARD.colour, PAPER, PAPER, RED];
  for (let row = 0; row < 2; row += 1) keys.forEach((key, i) => (
    grid.box(5 + i * 5, 10 + row * 3, body - 7 - row * 4, 3, 2, 3, row ? PAPER : key)));
  grid.softBox(3, 15, 1, 26, 15, 7, 3, (_x, _y, _z, u, v) => (v > 12 || u < 1 || u > 24 ? BRASS : look.colour))
    .box(6, 18, 8, 20, 9, 1, INK);
  drawFront(grid, 9, 19, 8, PRICE, { ".": rgb("#1f2b2b"), g: rgb("#8df2b8") }, ART_EFFECT.glow);
  openMoneyDrawer(grid, 1, body, look);
  return grid.box(30, 14, 8, 2, 9, 2, STEEL).softBox(29, 22, 7, 3, 4, 4, 1, RED);
}
/** What the last guest paid. */
const PRICE = ["ggg.ggg..ggg.", "..g.g....g.g.", ".g..ggg..g.g.", ".g....g..g.g.", ".g..ggg..ggg."] as const;
/** The drawer: green and violet notes on the left, gold and silver coins on the right. */
function openMoneyDrawer(grid: ArtGrid, x: number, z: number, look: ColourFinish): void {
  grid.box(x, 0, z, 30, 7, 12, look.colour).box(x + 2, 2, z, 26, 5, 10, null).box(x + 2, 1, z, 26, 1, 10, tone(INK, 0.9));
  for (const [left, note] of [[3, rgb("#3f9a4a")], [10, rgb("#8a5bc4")]] as const) {
    grid.box(x + left, 2, z, 6, 3, 9, (_x, _y, _z, u, _v, w) => (u > 1 && u < 4 && w > 2 && w < 6 ? PAPER : note));
  }
  for (const [cx, cz, coin] of [[19, 2.5, BRASS], [24.5, 3.5, STEEL], [20, 7, STEEL], [25, 7.5, BRASS]] as const) {
    oval(grid, x + cx, 2, z + cz, 2.5, 2.5, 3, (_x, y) => tone(coin, y === 4 ? 1.15 : 0.8));
  }
  grid.box(x + 12, 2, z + 11, 6, 3, 1, BRASS);
}

/** Till with a big leaning screen: four pictures of what is sold and a green pay key; a card reader with its card beside it. */
function tabletTill(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(35, 23, 16),
    wide = 23,
    high = 19;
  grid.roundTop(3, 0, 1, 17, 3, 14, 3, look.colour);
  for (let y = 0; y < high; y += 1) {
    const z = 9 - Math.floor(y / 3);
    grid.box(0, 4 + y, z, wide, 1, 3, INK);
    if (y > 0 && y < high - 1)
      grid.box(1, 4 + y, z + 2, wide - 2, 1, 1, (_x, _y, _z, u) => tillScreen(u, y - 1), ART_EFFECT.glow);
  }
  grid.softBox(25, 0, 5, 10, 5, 10, 1, INK).box(26, 4, 6, 8, 1, 3, rgb("#8df2d0"), ART_EFFECT.glow);
  grid.box(27, 4, 10, 6, 1, 4, (_x, _y, _z, u, _v, w) => (u % 2 === 0 && w % 2 === 0 ? PAPER : STEEL_DARK));
  return grid.box(26, 5, 3, 8, 8, 2, SKY.colour).box(26, 9, 4, 8, 2, 1, MUSTARD.colour);
}

/** The screen, 21 by 17: two rows of big tiles and the green pay key at its foot. */
function tillScreen(u: number, v: number): Rgb {
  if (v < 5) return u > 1 && u < 19 && v > 0 && v < 4 ? rgb("#4fb35a") : PAPER;
  const tile = Math.floor(u / 7) + (v > 10 ? 3 : 0), edge = u % 7 === 6 || v === 10 || v === 16;
  return edge ? PAPER : TILES[tile]!;
}
const TILES = [rgb("#ffb13d"), rgb("#ff8fa3"), rgb("#6cc3ea"), rgb("#c98a5c"), rgb("#8fd06a"), RED];

// ---------- machines that sell

const FLAVOURS = [
  rgb("#ffb6c6"), rgb("#7a4632"), rgb("#ffe9b0"), rgb("#a5d9a0"), rgb("#8f9be8"), rgb("#ffb347"), rgb("#fff6e6"), rgb("#d98cc8"),
];
/** Ice cream counter: eight tubs under a glass lid, a big lolly painted on the front. */
function iceCreamFreezer(look: ColourFinish): ArtGrid {
  const width = 56, grid = new ArtGrid(width, 44, 27), body = 30;
  grid.box(1, 0, 2, width - 2, 2, 22, INK).softBox(0, 1, 0, width, body - 1, 27, 2, enamel(PAPER, width, body));
  grid.box(1, 5, 26, width - 2, 4, 1, stripes(look.colour, PAPER, 4)).box(1, 24, 26, width - 2, 4, 1, look.colour);
  coolingGrid(grid, 6, 5, width - 12, 16);
  frontLollies(grid, width);
  grid.box(3, body - 7, 3, width - 6, 8, 21, null).box(3, body - 8, 3, width - 6, 1, 21, STEEL);
  for (let i = 0; i < 8; i += 1) {
    const x = 4 + (i % 4) * 12, z = 4 + Math.floor(i / 4) * 10, colour = FLAVOURS[i]!;
    grid.box(x, body - 7, z, 11, 5, 9, STEEL)
      .softBox(x + 1, body - 5, z + 1, 9, 4, 7, 2, (px, y, pz) => (
        y === body - 2 && (px + pz) % 4 === 0 ? tone(colour, 1.3) : (px - pz + 40) % 5 === 0 ? tone(colour, 0.88) : colour
      ));
  }
  grid.box(20, body - 2, 8, 2, 5, 2, STEEL).box(20, body + 3, 8, 2, 4, 2, CORAL.colour);
  // A glass hood on brass posts with little name cards.
  for (const x of [0, width - 2]) {
    grid.box(x, body, 1, 2, 12, 2, BRASS).box(x, body, 2, 2, 11, 10, (_x, _y, _z, _u, v, w) => (v + w < 13 ? GLASS : null));
  }
  grid.box(0, 42, 0, width, 2, 5, look.colour).box(2, 41, 1, width - 4, 1, 3, LAMP_LIGHT, ART_EFFECT.glow);
  for (let i = 0; i < 4; i += 1) {
    grid.box(7 + i * 12, body, 25, 5, 3, 1, (_x, _y, _z, u, v) => (v === 1 && u > 0 && u < 4 ? FLAVOURS[i + 4]! : PAPER));
  }
  return grid;
}

function frontLollies(grid: ArtGrid, width: number): void {
  const lolly = [".rrr.", "rrrrr", "rwrrr", "yyyyy", "yyyyy", "ggggg", "..s..", "..s.."];
  const cone = [".ppp.", "ppppp", "wpppp", "ccccc", ".cCc.", "..c.."];
  drawFront(grid, 8, 10, 26, lolly, { r: CORAL.colour, w: PAPER, y: MUSTARD.colour, g: TEAL.colour, s: HONEY.colour });
  drawFront(grid, width - 13, 10, 26, lolly, { r: SKY.colour, w: PAPER, y: rgb("#ff9dba"), g: PLUM.colour, s: HONEY.colour });
  drawFront(grid, 26, 13, 26, cone, { p: rgb("#ff9dba"), w: PAPER, c: CRUST, C: rgb("#e8ae5e") });
}

const CRISP_BAG = [
  "...bbbbbbbbbbb......",
  "...wbwbwbwbwbw......",
  "...bbbbbbbbbbb......",
  "..bbbwwwwwwbbbb.....",
  "..bbwwccccwwbbb.....",
  "..bbwccddccwbbb.....",
  "..bbwcccdccwbbb.....",
  "..bbwwccccwwbbb.cc..",
  "..bbbwwwwwwbbb.cccc.",
  "...bbbbbbbbbbb.cdcc.",
  "...wbwbwbwbwbw..cc..",
  "...bbbbbbbbbbb......",
] as const;

/** Snack machine: rows of bags and bars behind glass, keypad and flap. */
function snackMachine(look: ColourFinish): ArtGrid {
  const grid = vendingBody(look, "sweet"),
    snacks = [RED, MUSTARD.colour, TEAL.colour, PLUM.colour, rgb("#ff9f3f"), SKY.colour, ROSE.colour, LEAF];
  grid.box(3, 21, 24, 24, 42, 4, null).box(3, 21, 23, 24, 42, 1, rgb("#fff3d6"), ART_EFFECT.glow);
  for (let row = 0; row < 4; row += 1) {
    const y = 21 + row * 11;
    grid.box(3, y, 24, 24, 1, 3, STEEL);
    for (let i = 0; i < 4; i += 1) snack(grid, 4 + i * 6, y + 1, 24, (row + i) % 3, snacks[(i * 3 + row * 2) % snacks.length]!);
  }
  grid.box(2, 20, 27, 26, 1, 1, INK).box(2, 63, 27, 26, 1, 1, INK).box(2, 20, 27, 1, 44, 1, INK).box(27, 20, 27, 1, 44, 1, INK);
  glare(grid, 8, 40, 27, 12);
  for (const side of ["left", "right"] as const) {
    drawSide(grid, side, side === "left" ? 0 : VENDING_WIDTH - 1, 25, 4, CRISP_BAG, {
      b: look.id === MUSTARD.id ? CORAL.colour : MUSTARD.colour,
      w: PAPER,
      c: rgb("#ffd98a"),
      d: rgb("#d98a2f"),
    });
  }
  return payPanel(grid, 29, look);
}

function snack(grid: ArtGrid, x: number, y: number, z: number, kind: number, colour: Rgb): void {
  const wrap: ArtPaint = (_x, _y, _z, u, v) => (
    kind === 0 && (v === 0 || v === 7) ? tone(colour, 1.35) : v === 3 || (v === 4 && u > 0 && u < 4) ? PAPER : colour
  );
  if (kind === 2) grid.box(x, y, z, 2, 7, 2, wrap, ART_EFFECT.glow).box(x + 3, y, z, 2, 7, 2, wrap, ART_EFFECT.glow);
  else grid.box(x, y, z, 5, kind === 0 ? 8 : 6, 2, wrap, ART_EFFECT.glow);
}
const VENDING_WIDTH = 40, VENDING_HEIGHT = 72;
function vendingBody(look: ColourFinish, picture: "sweet" | "can"): ArtGrid {
  const grid = new ArtGrid(VENDING_WIDTH, VENDING_HEIGHT, 29);
  grid.box(1, 0, 2, VENDING_WIDTH - 2, 2, 24, INK)
    .softBox(0, 1, 0, VENDING_WIDTH, VENDING_HEIGHT - 1, 28, 2, enamel(look.colour, VENDING_WIDTH, VENDING_HEIGHT));
  coolingGrid(grid, 6, 8, 28, 50);
  // One sees the roof most from above, so it tells what is sold.
  grid.box(4, VENDING_HEIGHT - 1, 4, 32, 1, 20, (_x, _y, _z, u, _v, w) => tone(look.colour, u === 0 || w === 0 ? 0.7 : 0.86));
  roofPicture(grid, VENDING_WIDTH / 2, VENDING_HEIGHT - 1, 14, picture);
  return grid.box(6, 5, 27, 20, 9, 1, INK)
    .box(7, 6, 27, 18, 7, 1, (_x, _y, _z, _u, v) => (v === 6 ? tone(METAL, 1.2) : tone(METAL, 0.8)))
    .box(6, 14, 28, 20, 1, 1, tone(look.colour, 1.2));
}

function payPanel(grid: ArtGrid, x: number, look: ColourFinish): ArtGrid {
  const width = VENDING_WIDTH - x - 2;
  grid.box(x, 20, 27, width, 44, 1, tone(look.colour, 0.82))
    .box(x + 1, 55, 28, width - 2, 6, 1, INK)
    .box(x + 2, 57, 28, width - 4, 3, 1, (_x, _y, _z, u) => (u % 2 === 0 ? rgb("#8df2d0") : rgb("#24433f")), ART_EFFECT.glow);
  grid.box(x + 2, 42, 28, width - 4, 10, 1, (_x, _y, _z, u, v) => (u % 2 === 0 && v % 3 !== 2 ? PAPER : tone(look.colour, 0.6)));
  return grid.box(x + 2, 35, 28, width - 4, 3, 1, BRASS)
    .box(x + 4, 36, 28, 1, 1, 1, INK)
    .box(x + 2, 29, 28, 2, 2, 1, RED, ART_EFFECT.blink)
    .box(x + 5, 29, 28, 2, 2, 1, rgb("#8bd36b"), ART_EFFECT.glow);
}

/** Two bright streaks that make an opening read as glass. */
function glare(grid: ArtGrid, x: number, y: number, z: number, length: number): void {
  for (let i = 0; i < length; i += 1) {
    grid.set(x + i, y + i, z, rgb("#ffffff"), ART_EFFECT.glow).set(x + i + 1, y + i, z, rgb("#ffffff"), ART_EFFECT.glow);
  }
}

/** Drinks machine: sample cans on lit shelves, a button below each, a splash of colour on its door. */
function drinkMachine(look: ColourFinish): ArtGrid {
  const grid = vendingBody(look, "can"),
    cans = [RED, SKY.colour, MUSTARD.colour, rgb("#8bd36b"), rgb("#ff9f3f"), PLUM.colour, ROSE.colour];
  grid.box(3, 36, 24, 34, 30, 4, null).box(3, 36, 23, 34, 30, 1, rgb("#eafaff"), ART_EFFECT.glow);
  for (const row of [0, 1]) {
    const y = 36 + row * 15;
    grid.box(3, y, 24, 34, 4, 4, tone(PAPER, 0.95));
    for (let i = 0; i < 6; i += 1) {
      const x = 5 + i * 5 + (i > 2 ? 1 : 0),
        colour = cans[(i + row * 3) % cans.length]!,
        tall = row === 0 ? 8 : 6;
      grid.box(
        x,
        y + 4,
        25,
        4,
        tall,
        2,
        (_x, _y, _z, u, v) => (v === 0 ? STEEL : u === v - 2 ? PAPER : u === 0 ? tone(colour, 1.25) : colour),
        ART_EFFECT.glow,
      );
      grid.box(x, y + 1, 28, 3, 2, 1, i === 4 && row === 1 ? RED : rgb("#8bd36b"), ART_EFFECT.glow);
    }
  }
  drawFront(grid, 5, 17, 28, ORANGE_AND_BUBBLES, ORANGE_COLOURS);
  for (const side of ["left", "right"] as const) {
    drawSide(grid, side, side === "left" ? 0 : VENDING_WIDTH - 1, 33, 5, ORANGE_AND_BUBBLES, ORANGE_COLOURS);
    grid
      .box(side === "left" ? 0 : VENDING_WIDTH - 1, 14, 2, 1, 6, 24, tone(look.colour, 1.3))
      .box(side === "left" ? 0 : VENDING_WIDTH - 1, 22, 2, 1, 2, 24, PAPER);
  }
  grid.box(28, 19, 28, 8, 12, 1, tone(look.colour, 0.75)).box(30, 27, 28, 4, 2, 1, INK).box(30, 21, 28, 4, 3, 1, BRASS);
  return grid.box(29, 25, 28, 6, 1, 1, rgb("#8df2d0"), ART_EFFECT.glow);
}

/** Popcorn cart: a lit glass box heaped with big puffs, a red scoop in them, a striped roof and two big wheels. */
function popcornCart(look: ColourFinish): ArtGrid {
  const width = 42, depth = 26, left = 3, wide = 36, floor = 27, grid = new ArtGrid(width, 70, depth);
  grid.box(left + 1, 8, 4, wide - 2, floor - 8, 18, framed(wide - 2, floor - 8, look.colour));
  grid.box(left, floor - 3, 2, wide, 3, 21, (_x, _y, _z, _u, v) => tone(BRASS, v === 2 ? 1.15 : 0.8));
  for (const x of [0, width - 16]) grid.add(wheel(8, look.colour), x, 0, depth - 4).add(wheel(8, look.colour), x, 0, 2);
  popSign(grid, 12, 17, depth - 4);
  grid.box(left + 1, floor, 3, wide - 2, 32, 1, rgb("#ffe7a3"), ART_EFFECT.glow).box(left, floor, 2, wide, 32, 1, GLASS);
  for (const x of [left, left + wide - 2]) for (const z of [2, 21]) grid.box(x, floor, z, 2, 32, 2, BRASS);
  popcornHeap(grid, left + 2, floor);
  grid.bar(28, floor + 9, 15, 33, floor + 20, 13, 3, RED).softBox(24, floor + 7, 14, 8, 5, 6, 1, RED);
  const roof = floor + 32;
  grid.box(left - 1, roof, 0, wide + 2, 4, 25, (_x, _y, _z, u) => (Math.floor(u / 5) % 2 === 0 ? look.colour : PAPER));
  grid.box(left + 3, roof + 4, 3, wide - 6, 3, 18, (_x, _y, _z, u) => (Math.floor((u + 1) / 5) % 2 === 0 ? PAPER : look.colour));
  return grid.box(left + 8, roof + 7, 6, wide - 16, 2, 12, look.colour).box(left + 14, roof + 9, 9, 8, 2, 6, BRASS);
}

function popSign(grid: ArtGrid, x: number, y: number, z: number): void {
  drawFront(
    grid,
    x,
    y,
    z,
    [
      "yyyyyyyyyyyyyyyyyy",
      "yrrryyyrrryyrrryyy",
      "yryyryryyyryryyryy",
      "yrrryyryyyryrrryyy",
      "yryyyyyrrryyryyyyy",
      "yyyyyyyyyyyyyyyyyy",
    ],
    { y: CREAM.colour, r: RED },
  );
}

/** Puffs in three uneven steps, higher toward the back. */
function popcornHeap(grid: ArtGrid, x: number, y: number): void {
  const butter = rgb("#ffd46b"),
    lifts = [1, 3, 0, 2, 4, 1, 2, 0];
  for (let step = 0; step < 3; step += 1) grid.box(x, y + step * 4, 4, 32, 4, 16 - step * 5, butter, ART_EFFECT.glow);
  for (let row = 2; row >= 0; row -= 1) {
    for (let i = 0; i < 7; i += 1) {
      puff(
        grid,
        x + (row % 2) * 2 + i * 4 + (i % 2),
        y + row * 5 + lifts[(i * 3 + row) % 8]!,
        16 - row * 5 + (i % 2),
        ART_EFFECT.glow,
      );
    }
  }
}

const CONE_DRAWING = [
  "....p....",
  "...ppp...",
  "...sspp..",
  "..pppppp.",
  "..ssspppp",
  ".pppppppp",
  ".ssssssss",
  "..CcCcCc.",
  "..cCcCcC.",
  "...CcCc..",
  "...cCcC..",
  "....Cc...",
] as const;

/** Soft-serve machine with three taps and a giant swirl on its roof. */
function softServe(look: ColourFinish): ArtGrid {
  const width = 28, grid = new ArtGrid(width, 83, 26), swirl = rgb("#fff6e6");
  for (const x of [2, 22]) for (const z of [2, 19]) grid.cylinder(x + 2, 0, z + 2, 2, 3, INK);
  grid.softBox(0, 3, 0, width, 50, 18, 2, enamel(look.colour, width, 50))
    .softBox(0, 36, 0, width, 17, 22, 2, (_x, _y, _z, u, v) => (v < 2 ? STEEL_DARK : enamelTone(look.colour, u)));
  coolingGrid(grid, 4, 7, width - 8, 34);
  for (const side of ["left", "right"] as const) {
    drawSide(grid, side, side === "left" ? 0 : width - 1, 17, 4, CONE_DRAWING, {
      p: swirl, s: tone(swirl, 0.86), c: CRUST, C: rgb("#eeb565"),
    });
  }
  grid.box(3, 5, 18, width - 6, 13, 1, (_x, _y, _z, _u, v) => (v % 3 === 0 ? tone(look.colour, 0.66) : tone(look.colour, 1.08)))
    .box(1, 19, 17, width - 2, 3, 9, STEEL)
    .box(3, 21, 18, width - 6, 1, 7, (x) => (x % 2 === 0 ? STEEL_DARK : INK))
    .box(2, 22, 17, width - 4, 14, 1, tone(STEEL, 1.05));
  [rgb("#ffb6c6"), swirl, rgb("#7a4632")].forEach((flavour, i) => {
    const x = 4 + i * 8;
    grid.box(x, 33, 18, 4, 4, 5, STEEL)
      .box(x + 1, 38, 21, 2, 6, 3, INK)
      .box(x + 1, 43, 21, 2, 2, 3, CORAL.colour)
      .box(x, 47, 21, 4, 3, 1, flavour);
  });
  grid.add(coneSign(rgb("#fff6e6"), 0.62), 9, 22, 17)
    .box(13, 31, 20, 2, 3, 2, swirl)
    .box(11, 46, 21, 6, 5, 1, rgb("#24433f"), ART_EFFECT.glow)
    .box(12, 48, 21, 4, 1, 1, rgb("#8df2d0"), ART_EFFECT.glow);
  grid.box(4, 47, 21, 4, 3, 1, rgb("#ffb6c6")).box(20, 47, 21, 4, 3, 1, rgb("#7a4632"));
  return grid.add(coneSign(look.id === ROSE.id ? swirl : rgb("#ffb6c6"), 1.25), 5, 53, 1);
}

const enamelTone = (colour: Rgb, u: number): Rgb => (u === 2 ? tone(colour, 1.22) : u > 25 ? tone(colour, 0.9) : colour);
/** A wafer cone with a swirl of ice cream; `scale` 1 is 13 wide. */
function coneSign(cream: Rgb, scale: number): ArtGrid {
  const wide = Math.ceil(13 * scale), middle = wide / 2, size = (n: number) => Math.max(1, Math.round(n * scale));
  const rings = [6.4, 5.2, 3.8, 2.2], ring = size(3), waferHeight = size(9);
  const grid = new ArtGrid(wide, waferHeight + ring * rings.length + size(2), wide);
  grid.cylinder(
    middle, 0, middle, 1.8 * scale, waferHeight,
    (x, y, z) => ((x + y) % 4 === 0 || (z + y) % 4 === 0 ? CRUST : rgb("#eeb565")),
    0, 4.6 * scale,
  );
  // Each ring of cream is darker below, so that the swirl shows.
  rings.forEach((radius, i) => grid.cylinder(middle, waferHeight + i * ring, middle, radius * scale, ring, (_x, y) => tone(
    cream, y === waferHeight + i * ring ? 0.86 : 1 + i * 0.05,
  )
  )
  );
  return grid.cylinder(middle, waferHeight + rings.length * ring, middle, 1.1 * scale, size(2), tone(cream, 1.25));
}

// ---------- the list

type CafeThing = {
  model: string; en: string; th: string; search: readonly string[]; size: ArtModelDef["size"]; looks: readonly ColourFinish[];
  placed: Pick<ArtModelDef, "solid" | "small" | "top" | "light">; build: (look: ColourFinish) => ArtGrid;
};
const FLOOR = { solid: true } as const, SMALL = { small: true } as const;
const lamp = (hex: string, radiusM = 1.6) => ({ solid: true, light: { radiusM, colour: rgb(hex) } }) as const;
const CAFE_THINGS: readonly CafeThing[] = [
  {
    model: "cafe-menu-easel",
    en: "Menu board on an easel",
    th: "กระดานเมนูตั้งพื้น",
    search: ["sign", "chalkboard", "ป้ายเมนู"],
    size: [26, 50, 18],
    looks: [HONEY, WALNUT, WHITEWOOD, TEAL],
    placed: FLOOR,
    build: menuEasel,
  },
  {
    model: "cafe-till",
    en: "Old till",
    th: "เครื่องคิดเงินโบราณ",
    search: ["cash register", "เก็บเงิน", "แคชเชียร์"],
    size: [32, 30, 30],
    looks: [CORAL, TEAL, CREAM, WALNUT],
    placed: SMALL,
    build: till,
  },
  {
    model: "cafe-till-tablet",
    en: "Screen till with card reader",
    th: "จอคิดเงินพร้อมเครื่องรูดบัตร",
    search: ["cash register", "card reader", "เก็บเงิน", "แคชเชียร์"],
    size: [35, 23, 16],
    looks: [HONEY, WALNUT, WHITEWOOD],
    placed: SMALL,
    build: tabletTill,
  },
  {
    model: "cafe-ice-cream-freezer",
    en: "Ice cream counter",
    th: "ตู้ไอศกรีมตัก",
    search: ["freezer", "gelato", "ไอติม"],
    size: [56, 44, 27],
    looks: [ROSE, MINT, SKY, BUTTER],
    placed: lamp("#fff0c8"),
    build: iceCreamFreezer,
  },
  {
    model: "cafe-soft-serve",
    en: "Soft-serve machine",
    th: "เครื่องทำซอฟต์เสิร์ฟ",
    search: ["ice cream", "ไอศกรีม", "ไอติม"],
    size: [28, 83, 26],
    looks: [ROSE, MINT, SKY, CORAL],
    placed: FLOOR,
    build: softServe,
  },
  {
    model: "cafe-popcorn-cart",
    en: "Popcorn cart",
    th: "รถเข็นป๊อปคอร์น",
    search: ["cinema", "party", "ข้าวโพดคั่ว"],
    size: [42, 70, 26],
    looks: [TOMATO, TEAL, NAVY],
    placed: lamp("#ffe0a0"),
    build: popcornCart,
  },
  {
    model: "vending-snacks",
    en: "Snack machine",
    th: "ตู้ขายขนมอัตโนมัติ",
    search: ["vending machine", "ตู้กด", "ขนม"],
    size: [VENDING_WIDTH, VENDING_HEIGHT, 29],
    looks: [CORAL, TEAL, NAVY, MUSTARD, PLUM],
    placed: lamp("#fff0c8"),
    build: snackMachine,
  },
  {
    model: "vending-drinks",
    en: "Drinks machine",
    th: "ตู้ขายน้ำอัตโนมัติ",
    search: ["vending machine", "ตู้กด", "กระป๋อง"],
    size: [VENDING_WIDTH, VENDING_HEIGHT, 29],
    looks: [SKY, TOMATO, TEAL, PEARL, MUSTARD],
    placed: lamp("#dff4ff"),
    build: drinkMachine,
  },
];

const COUNTERS = [
  {
    model: "cafe-counter",
    en: "Café counter",
    th: "เคาน์เตอร์คาเฟ่",
    size: [64, RUN_TOP, RUN_DEPTH],
    placed: { solid: true, top: RUN_TOP },
    build: (look: KitchenFinish) => cafeCounter(64, look),
  },
  {
    model: "cafe-counter-short",
    en: "Short café counter",
    th: "เคาน์เตอร์คาเฟ่สั้น",
    size: [32, RUN_TOP, RUN_DEPTH],
    placed: { solid: true, top: RUN_TOP },
    build: (look: KitchenFinish) => cafeCounter(32, look),
  },
  {
    model: "cafe-counter-corner",
    en: "Round café counter end",
    th: "มุมโค้งเคาน์เตอร์คาเฟ่",
    size: [RUN_DEPTH, RUN_TOP, RUN_DEPTH],
    placed: { solid: true, top: RUN_TOP },
    build: cafeCorner,
  },
  {
    model: "cafe-pastry-case",
    en: "Glass case with cakes",
    th: "ตู้โชว์เค้ก",
    size: [64, CASE_HEIGHT, RUN_DEPTH],
    placed: { solid: true, light: { radiusM: 1.5, colour: rgb("#fff0c8") } },
    build: pastryCase,
  },
] as const;

export const KITCHEN_CAFE_MODELS: readonly ArtModelDef[] = [
  ...COUNTERS.flatMap((counter) =>
    inFinishes(KITCHENS, (look) => ({
      model: counter.model,
      category: "kitchen",
      name: { en: counter.en, th: counter.th },
      search: ["coffee shop", "bakery", "ร้านกาแฟ", "เค้ก"],
      size: counter.size,
      ...counter.placed,
      build: () => counter.build(look),
    })),
  ),
  ...inFinishes(BARS, (look) => ({
    model: "bar-counter",
    category: "kitchen",
    name: { en: "Bar with beer taps", th: "บาร์พร้อมหัวกดเบียร์" },
    search: ["pub", "beer", "เบียร์"],
    size: [72, 60, 26],
    solid: true,
    top: BAR_TOP,
    build: () => barCounter(look),
  })),
  ...inFinishes(BARS, (look) => ({
    model: "bar-shelf",
    category: "kitchen",
    name: { en: "Bar shelf with bottles", th: "ชั้นวางขวดหลังบาร์" },
    search: ["pub", "drinks", "ขวด"],
    size: [72, 80, 15],
    solid: true,
    light: { radiusM: 1.8, colour: LAMP_LIGHT },
    build: () => barShelf(look),
  })),
  ...CAFE_THINGS.flatMap((thing) =>
    inFinishes(thing.looks, (look) => ({
      model: thing.model,
      category: "kitchen",
      name: { en: thing.en, th: thing.th },
      search: ["café", "คาเฟ่", ...thing.search],
      size: thing.size,
      ...thing.placed,
      build: () => thing.build(look),
    })),
  ),
];
