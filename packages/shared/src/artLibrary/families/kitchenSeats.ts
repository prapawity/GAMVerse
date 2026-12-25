import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL,
  CREAM,
  FABRICS,
  HONEY,
  INK,
  MUSTARD,
  NAVY,
  PAPER,
  ROSE,
  TEAL,
  WALNUT,
  WOODS,
  rgb,
  tone,
  wood,
} from "../materials.js";
import {
  BRASS, LEAF, LEAF_DARK, MINT, PEARL, RED, SKY, STEEL, STEEL_DARK, TOMATO, colourFinish, drawTop, framed, marble, oval, terrazzo,
  type ColourFinish,
} from "./kitchenParts.js";
import { beerMug } from "./kitchenDrinks.js";
import { noodleWaves } from "./kitchenMeals.js";

// Stools, chairs, booths and tables of the café.

const SEAT = 14, BAR_SEAT = 23, TABLE_TOP = 23;
const CORNERS = [[0, 0], [1, 0], [0, 1], [1, 1]] as const;

/** Four legs that spread a little toward the floor, with a ring of cross bars. */
function legs(grid: ArtGrid, size: number, height: number, paint: Rgb, barAt?: number): void {
  const inner = 3, outer = size - 3;
  for (const [right, front] of CORNERS) {
    const top = (side: 0 | 1) => (side ? outer - 1 : inner + 1), foot = (side: 0 | 1) => (side ? outer + 1 : inner - 1);
    grid.bar(foot(right), 0, foot(front), top(right), height - 2, top(front), 2, right ? tone(paint, 0.9) : paint);
  }
  if (barAt === undefined) return;
  grid.box(2, barAt, 2, size - 4, 2, 2, tone(paint, 0.85)).box(2, barAt, size - 4, size - 4, 2, 2, paint);
  grid.box(2, barAt + 2, 3, 2, 2, size - 6, tone(paint, 0.85)).box(size - 4, barAt + 2, 3, 2, 2, size - 6, tone(paint, 0.85));
}

/** A round cushion with piping and a button. */
function roundCushion(grid: ArtGrid, x: number, y: number, z: number, radius: number, colour: Rgb): void {
  grid.cylinder(x, y, z, radius, 1, tone(colour, 0.72)).cylinder(x, y + 1, z, radius, 1, colour);
  grid.cylinder(x, y + 2, z, radius - 0.8, 1, (px, _y, pz) => {
    const dx = Math.abs(px + 0.5 - x), dz = Math.abs(pz + 0.5 - z);
    if (dx < 1.1 && dz < 1.1) return tone(colour, 0.66);
    return Math.hypot(dx, dz) > radius - 2 ? tone(colour, 1.16) : dx < 1 || dz < 1 ? tone(colour, 0.9) : colour;
  });
}

// ---------- bar stools

function roundBarStool(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(16, BAR_SEAT, 16);
  legs(grid, 16, BAR_SEAT - 2, WALNUT.colour, 7);
  roundCushion(grid, 8, BAR_SEAT - 3, 8, 7.4, look.colour);
  return grid;
}

/** Diner stool: wide chrome foot, a post, thick cushion with a shiny band. */
function dinerStool(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(16, BAR_SEAT + 1, 16);
  grid.cylinder(8, 0, 8, 6.6, 1, STEEL_DARK)
    .cylinder(8, 1, 8, 5.4, 1, tone(STEEL, 1.15))
    .cylinder(8, 2, 8, 3, 1, STEEL_DARK)
    .cylinder(8, 3, 8, 1.6, 14, (x) => tone(STEEL, x < 8 ? 1.3 : 0.75));
  grid.box(3, 8, 7, 10, 2, 2, (_x, y) => tone(STEEL, y === 9 ? 1.2 : 0.8))
    .cylinder(8, 16, 8, 4, 3, STEEL_DARK)
    .cylinder(8, 19, 8, 7.8, 2, (_x, y) => tone(STEEL, y === 20 ? 1.25 : 0.85));
  roundCushion(grid, 8, 21, 8, 7.8, look.colour);
  return grid;
}

/** Bar chair on long dark legs with a brass foot bar: a padded seat and, above a clear gap, a padded back on two posts. */
function backBarStool(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(18, 42, 15), under = tone(look.colour, 0.6);
  for (const [right, front] of CORNERS) {
    const x = right ? 15 : 1, z = front ? 12 : 1;
    grid.box(x, 0, z, 2, BAR_SEAT - 3, 2, front ? INK : tone(INK, 0.8));
  }
  grid.box(1, 7, 12, 16, 3, 3, BRASS).box(1, 11, 3, 2, 2, 9, INK).box(15, 11, 3, 2, 2, 9, INK);
  grid.roundTop(0, BAR_SEAT - 4, 0, 18, 2, 15, 2, under).roundTop(0, BAR_SEAT - 2, 0, 18, 2, 15, 2, look.colour);
  for (const x of [3, 13]) grid.box(x, BAR_SEAT, 0, 2, 8, 2, INK);
  return grid.softBox(0, BAR_SEAT + 7, 0, 18, 12, 3, 2, (_x, y) => tone(look.colour, y > BAR_SEAT + 16 ? 1.2 : 1));
}

/** Tall wooden stool: a flat seat with a shallow dip, less deep than wide, on four long spread legs with a foot bar. */
function saddleStool(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(20, BAR_SEAT, 14), dark = tone(look.colour, 0.72), low = BAR_SEAT - 4;
  for (const [right, front] of CORNERS) {
    grid.bar(right ? 18 : 2, 0, front ? 12 : 2, right ? 15 : 5, low, front ? 9 : 4, 2, front ? tone(look.colour, 0.88) : dark);
  }
  grid.box(3, 7, 10, 14, 3, 2, tone(look.colour, 1.1)).box(3, 10, 2, 14, 2, 2, dark);
  grid.roundTop(0, low, 0, 20, 3, 12, 4, (_x, y) => tone(look.colour, y === low ? 0.75 : 1));
  grid.roundTop(0, BAR_SEAT - 1, 0, 20, 1, 12, 4, tone(look.colour, 1.1));
  // The dip is only painted: a soft darker oval in the middle.
  const isDip = (u: number, _v: number, t: number) => ((u - 5.5) / 6) ** 2 + ((t - 3.5) / 4) ** 2 < 1;
  return grid.shape(4, BAR_SEAT - 1, 2, 12, 1, 8, isDip, tone(look.colour, 0.93));
}

// ---------- chairs

/** Ladder-back chair: wooden seat with a plain cushion that leaves the wood around it to be seen. */
function ladderChair(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(20, 36, 17), frame = HONEY.colour, dark = tone(frame, 0.75);
  for (const [right, front] of CORNERS) {
    grid.box(right ? 17 : 1, 0, front ? 14 : 1, 2, front ? SEAT - 3 : 36, 2, front ? frame : tone(frame, 0.9));
  }
  grid.box(2, 5, 14, 16, 2, 2, dark).box(1, 7, 2, 2, 1, 13, dark).box(17, 7, 2, 2, 1, 13, dark);
  grid.roundTop(0, SEAT - 4, 0, 20, 2, 17, 2, (_x, y) => tone(frame, y === SEAT - 4 ? 0.75 : 1.05));
  grid.roundTop(3, SEAT - 2, 4, 14, 2, 11, 3, (_x, y) => tone(look.colour, y === SEAT - 1 ? 1.08 : 0.8));
  // Three broad steps with open space between them.
  for (const y of [18, 24, 30]) grid.box(3, y, 1, 14, 3, 2, (_x, py) => tone(frame, py === y + 2 ? 1.15 : 0.95));
  return grid;
}

/** Bent wood chair: round woven seat, hoop back with an inner loop. */
function bentwoodChair(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(18, 36, 18), frame = look.colour, dark = tone(frame, 0.75);
  for (const [right, front] of CORNERS) {
    grid.bar(right ? 15 : 3, 0, front ? 16 : 2, right ? 14 : 4, SEAT - 3, front ? 14 : 4, 2, front ? frame : dark);
  }
  grid.shape(2, 5, 2, 14, 1, 14, (u, _v, t) => { const far = Math.hypot(u - 6.5, t - 6.5); return far < 7 && far > 5; }, dark);
  grid.cylinder(9, SEAT - 3, 9, 8.6, 3, (x, y, z) => {
    if (y < SEAT - 1 || Math.hypot(x - 8.5, z - 8.5) > 6.6) return y === SEAT - 1 ? tone(frame, 1.12) : frame;
    return (x + z) % 2 === 0 ? rgb("#f0d59a") : rgb("#dcb570");
  });
  const hoop = (width: number, height: number, thick: number, paint: Rgb): void => {
    grid.shape(9 - width, SEAT - 1, 1, width * 2, height, 2, (u, v) => {
      const dx = Math.abs(u + 0.5 - width), up = Math.max(0, v - (height - width));
      const far = Math.hypot(dx, up);
      return far <= width && far > width - thick;
    }, paint);
  };
  hoop(8, 23, 2, frame);
  hoop(5, 17, 2, dark);
  return grid;
}

/** Pressed steel chair with a slotted back. */
function steelChair(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(18, 32, 18),
    dark = tone(look.colour, 0.7);
  for (const [right, front] of CORNERS) {
    grid.bar(
      right ? 16 : 2,
      0,
      front ? 16 : 2,
      right ? 15 : 3,
      SEAT - 2,
      front ? 15 : 3,
      2,
      right ? tone(look.colour, 0.85) : look.colour,
    );
  }
  grid
    .box(2, 8, 15, 14, 1, 2, dark)
    .roundTop(1, SEAT - 3, 1, 16, 3, 16, 3, (x, y, z) =>
      y === SEAT - 1 && x > 4 && x < 13 && z > 5 && z < 14
        ? x === 5 || z === 6
          ? tone(look.colour, 0.75)
          : tone(look.colour, 0.93)
        : y === SEAT - 3
          ? dark
          : look.colour,
    );
  drawTop(grid, 7, SEAT - 1, 9, ["o.o", "...", "o.o"], { o: dark });
  for (const x of [1, 15]) grid.box(x, SEAT, 1, 2, 14, 2, look.colour);
  // Three upright bars under a broad top rail.
  for (const x of [5, 8, 11]) grid.box(x, SEAT, 1, 2, 13, 2, tone(look.colour, 0.88));
  return grid.softBox(1, 25, 1, 16, 7, 2, 2, (_x, y) => tone(look.colour, y > 29 ? 1.2 : 1));
}

/** Street café chair of woven cane in two colours. */
function caneChair(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(19, 33, 18), cane = rgb("#c98748");
  const weave: ArtPaint = (x, y, z) => (((x + 1) >> 1) + (y >> 1) + (z >> 1)) % 2 === 0 ? look.colour : PAPER;
  for (const [right, front] of CORNERS) {
    grid.box(right ? 16 : 1, 0, front ? 15 : 1, 2, front ? SEAT - 2 : 30, 2, (_x, y) => (y % 5 === 4 ? tone(cane, 0.7) : cane));
  }
  grid.box(2, 6, 15, 15, 1, 2, cane).box(2, 8, 2, 1, 1, 14, cane).box(16, 8, 2, 1, 1, 14, cane);
  grid.roundTop(0, SEAT - 3, 0, 19, 2, 18, 3, cane).roundTop(1, SEAT - 1, 1, 17, 1, 16, 3, weave);
  grid.softBox(2, 17, 1, 15, 15, 2, 3, weave)
    .shape(1, 16, 1, 17, 17, 2, (u, v) => !insideRounded(u - 1, v - 1, 15, 15, 3) && insideRounded(u, v, 17, 17, 4), cane);
  return grid;
}

function insideRounded(u: number, v: number, width: number, height: number, radius: number): boolean {
  if (u < 0 || v < 0 || u >= width || v >= height) return false;
  const dx = Math.max(0, radius - 0.5 - u, u - (width - radius - 0.5)),
    dy = Math.max(0, radius - 0.5 - v, v - (height - radius - 0.5));
  return dx * dx + dy * dy <= (radius + 0.15) ** 2;
}

/** The stackable plastic stool of every street kitchen. */
function plasticStool(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(16, SEAT, 16), dark = tone(look.colour, 0.7);
  for (const [right, front] of CORNERS) {
    grid.bar(right ? 14 : 2, 0, front ? 14 : 2, right ? 13 : 3, SEAT - 4, front ? 13 : 3, 3, (x) => (
      x % 7 === 1 ? tone(look.colour, 1.2) : look.colour
    ));
  }
  grid.box(3, 4, 13, 10, 2, 2, dark).box(3, 4, 1, 10, 2, 2, dark).box(1, 4, 3, 2, 2, 10, dark).box(13, 4, 3, 2, 2, 10, dark);
  grid.roundTop(1, SEAT - 4, 1, 14, 3, 14, 3, (_x, y) => (y === SEAT - 4 ? dark : look.colour))
    .roundTop(2, SEAT - 1, 2, 12, 1, 12, 2, (x, _y, z) => (
      (x === 7 || x === 8) && (z === 7 || z === 8) ? INK : (x + z) % 5 === 0 ? tone(look.colour, 0.88) : tone(look.colour, 1.08)
    ));
  return grid;
}

// ---------- booth

/** Padded bench of a diner booth: upright pipes in its back, a wooden plinth and cap, a small cushion at one end. */
function boothBench(width: number, look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(width, 41, 26),
    timber = WALNUT.colour,
    seam = tone(look.colour, 0.86);
  grid
    .box(1, 0, 2, width - 2, 4, 22, tone(timber, 0.7))
    .box(0, 4, 0, width, 6, 24, wood(timber, 40))
    .box(0, 4, 0, width, 34, 3, timber);
  for (let x = 0; x < width; x += 16) grid.box(x, 5, 0, 16, 32, 1, framed(16, 32, wood(timber, 40, "y")));
  for (let x = 0; x < width; x += 32) {
    grid.softBox(x, 9, 6, 32, 6, 20, 2, (px, y, pz) =>
      y === 9 ? tone(look.colour, 0.7) : pz === 24 ? tone(look.colour, 1.15) : px % 8 === 0 && y === 14 ? seam : look.colour,
    );
  }
  grid.softBox(1, 13, 2, width - 2, 26, 7, 2, (x) => {
    const place = (x - 1) % 8;
    return place === 0
      ? tone(look.colour, 0.68)
      : place === 2
        ? tone(look.colour, 1.22)
        : place > 5
          ? tone(look.colour, 0.9)
          : look.colour;
  });
  grid.roundTop(0, 38, 0, width, 3, 9, 1, wood(timber, 5)).box(0, 40, 0, width, 1, 9, wood(tone(timber, 1.1), 5));
  for (const x of [0, width - 2]) grid.box(x, 4, 0, 2, 35, 10, timber).box(x, 4, 10, 2, 10, 14, timber);
  const pillow = look.id === MUSTARD.id ? CORAL.colour : MUSTARD.colour;
  return grid.softBox(width / 2 - 6, 14, 8, 13, 11, 5, 2, (x, y) =>
    (x + y) % 5 === 0 || (x - y + 40) % 5 === 0 ? tone(pillow, 1.35) : pillow,
  );
}

/** Booth table on one post: steel edge, menu, ketchup and napkins at the wall side. */
function boothTable(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(44, 34, 32);
  const edge: ArtPaint = (_x, y) => tone(STEEL, y === TABLE_TOP - 1 ? 1.25 : y === TABLE_TOP - 2 ? 0.75 : 1);
  grid.roundTop(14, 0, 8, 16, 2, 16, 4, INK).box(19, 2, 13, 6, TABLE_TOP - 5, 6, (x) => tone(STEEL_DARK, x === 20 ? 1.3 : 1));
  grid.roundTop(0, TABLE_TOP - 3, 0, 44, 3, 32, 3, edge)
    .roundTop(1, TABLE_TOP - 1, 1, 42, 1, 30, 3, look.id === "white" ? terrazzo(PAPER) : wood(look.colour, 8));
  grid.box(17, TABLE_TOP, 2, 7, 7, 4, (_x, y, _z, u) => (y > TABLE_TOP + 4 && u > 0 && u < 6 ? PAPER : STEEL))
    .roundTop(26, TABLE_TOP, 2, 3, 6, 3, 0, RED)
    .box(27, TABLE_TOP + 6, 3, 1, 2, 1, RED)
    .roundTop(30, TABLE_TOP, 2, 3, 6, 3, 0, MUSTARD.colour)
    .box(31, TABLE_TOP + 6, 3, 1, 2, 1, MUSTARD.colour);
  return grid.box(11, TABLE_TOP, 3, 1, 11, 5, CORAL.colour).box(12, TABLE_TOP, 3, 1, 11, 5, PAPER);
}

// ---------- tables

/** Cast foot with four toes and a post. */
function castFoot(grid: ArtGrid, x: number, z: number, height: number, metal: Rgb = INK): void {
  grid.box(x - 9, 0, z - 2, 18, 2, 4, metal)
    .box(x - 2, 0, z - 9, 4, 2, 18, metal)
    .box(x - 5, 2, z - 1, 10, 1, 2, metal)
    .box(x - 1, 2, z - 5, 2, 1, 10, metal);
  grid.box(x - 2, 2, z - 2, 4, height - 4, 4, (px) => (px === x - 2 ? tone(metal, 1.25) : metal))
    .box(x - 3, height - 5, z - 3, 6, 2, 6, metal);
}

/** Round table top: edge band, boards or stone inside. */
function roundTableTop(grid: ArtGrid, middle: number, y: number, surface: ArtPaint, edge: Rgb): void {
  grid.cylinder(middle, y - 3, middle, middle - 0.3, 3, (_x, py) => tone(edge, py === y - 1 ? 1.12 : py === y - 3 ? 0.72 : 0.92))
    .cylinder(middle, y - 1, middle, middle - 1.8, 1, surface);
}

function roundTable(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(32, TABLE_TOP, 32);
  castFoot(grid, 16, 16, TABLE_TOP);
  roundTableTop(grid, 16, TABLE_TOP, wood(look.colour, 6), look.colour);
  return grid;
}

/** Bistro table: round stone top with grey veins and a brass band, a brass foot, a cup of coffee on it. */
function stoneTable(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(30, TABLE_TOP + 7, 30);
  const stoneTop = look.id === CONFETTI.id ? terrazzo(look.colour) : marble(look.colour);
  grid.cylinder(15, 0, 15, 8, 1, tone(BRASS, 0.75))
    .cylinder(15, 1, 15, 6, 1, BRASS)
    .cylinder(15, 2, 15, 2, TABLE_TOP - 5, (x) => tone(BRASS, x === 13 ? 1.3 : x > 15 ? 0.8 : 1))
    .cylinder(15, TABLE_TOP - 5, 15, 5, 2, BRASS);
  roundTableTop(grid, 15, TABLE_TOP, stoneTop, BRASS);
  return cupOfCoffee(grid, 12, TABLE_TOP, 10, look.id === CONFETTI.id ? TEAL.colour : CORAL.colour);
}
/** A cup of coffee on a white saucer: says that this is a café table. Its middle stands at (x, z). */
function cupOfCoffee(grid: ArtGrid, x: number, y: number, z: number, colour: Rgb): ArtGrid {
  oval(grid, x, y, z, 7, 5.5, 1, PAPER);
  oval(grid, x - 0.5, y + 1, z - 0.5, 4.5, 4, 6, colour);
  oval(grid, x - 0.5, y + 6, z - 0.5, 3.5, 3, 1, rgb("#5b3524"));
  return grid.box(x + 4, y + 2, z - 1, 3, 4, 2, colour).box(x + 4, y + 3, z - 1, 2, 2, 2, null);
}
const WHITE_MARBLE = colourFinish("white-marble", "white marble", "หินอ่อนขาว", "#f6f1ea");
const PINK_MARBLE = colourFinish("pink-marble", "pink marble", "หินอ่อนชมพู", "#f3c4c0");
const GREEN_MARBLE = colourFinish("green-marble", "green marble", "หินอ่อนเขียว", "#6fae93");
const CONFETTI = colourFinish("confetti", "confetti stone", "หินขัดหลากสี", "#f5ecdc");

/** Square wooden table with straight legs and a rail; a cup of coffee and a small vase stand on its plain boards. */
function squareTable(look: ColourFinish): ArtGrid {
  const size = 32, grid = new ArtGrid(size, TABLE_TOP + 13, size), dark = tone(look.colour, 0.74);
  for (const [right, front] of CORNERS) {
    grid.box(right ? 26 : 2, 0, front ? 26 : 2, 4, TABLE_TOP - 3, 4, right ? tone(dark, 0.9) : dark);
  }
  grid.box(4, 5, 14, 24, 2, 3, dark).box(3, TABLE_TOP - 7, 3, 26, 4, 26, tone(look.colour, 0.82))
    .box(4, TABLE_TOP - 7, 4, 24, 4, 24, null);
  grid.roundTop(0, TABLE_TOP - 3, 0, size, 3, size, 2, (_x, y) => tone(look.colour, y === TABLE_TOP - 3 ? 0.7 : 1.05))
    .roundTop(1, TABLE_TOP - 1, 1, size - 2, 1, size - 2, 2, wood(look.colour, 10));
  return addVase(cupOfCoffee(grid, 11, TABLE_TOP, 17, CORAL.colour), 23, TABLE_TOP, 9);
}

/** Checked cloth over a table: big squares, corners hanging down, a vase in the middle. */
function clothTable(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(34, 36, 34), light = tone(PAPER, 0.99), mixed = blend(look.colour);
  const check: ArtPaint = (x, y, z) => {
    const across = Math.floor((x + 1) / 4) % 2 === 0, along = Math.floor((z + 1 + (TABLE_TOP - 1 - y)) / 4) % 2 === 0;
    return across && along ? look.colour : across || along ? mixed : light;
  };
  for (const [right, front] of CORNERS) grid.box(right ? 27 : 4, 0, front ? 27 : 4, 3, TABLE_TOP - 4, 3, WALNUT.colour);
  grid.box(1, TABLE_TOP - 8, 1, 32, 8, 32, check)
    .box(2, TABLE_TOP - 8, 2, 30, 7, 30, null)
    .box(0, TABLE_TOP - 11, 0, 6, 10, 6, check)
    .box(28, TABLE_TOP - 11, 28, 6, 10, 6, check)
    .box(0, TABLE_TOP - 11, 28, 6, 10, 6, check)
    .box(28, TABLE_TOP - 11, 0, 6, 10, 6, check);
  grid.box(3, TABLE_TOP - 11, 3, 28, 10, 28, null);
  return addVase(grid, 17, TABLE_TOP, 14);
}

const blend = (colour: Rgb): Rgb => tone(colour, 1.3);
/** Small vase with three flowers. */
function addVase(grid: ArtGrid, x: number, y: number, z: number): ArtGrid {
  grid.cylinder(x, y, z, 2.4, 5, (px) => (px === x - 2 ? rgb("#ffffff") : SKY.colour))
    .box(x - 1, y + 5, z - 1, 2, 3, 2, LEAF_DARK)
    .box(x - 3, y + 6, z, 2, 2, 1, LEAF)
    .box(x + 1, y + 6, z, 2, 1, 1, LEAF);
  for (const [dx, dy, dz, colour] of [[-4, 8, -1, CORAL.colour], [0, 10, -1, MUSTARD.colour], [2, 7, 0, ROSE.colour]] as const) {
    grid.box(x + dx, y + dy, z + dz, 3, 3, 3, (_x, _y, _z, u, v, w) => (
      u === 1 && w > 0 && v === 1 ? PAPER : (u + v + w) % 2 === 0 || (u === 1 && v === 1) ? colour : null
    ));
  }
  return grid;
}

const HIGH_TOP = 34;
/** High table to stand at: a top much wider than any stool seat, a long post, a beer and a menu card on it. */
function highTable(look: ColourFinish): ArtGrid {
  const wide = 36, grid = new ArtGrid(wide, HIGH_TOP + 16, wide), middle = wide / 2;
  castFoot(grid, middle, middle, HIGH_TOP);
  roundTableTop(grid, middle, HIGH_TOP, wood(look.colour, 9), look.colour);
  grid.add(beerMug(), 6, HIGH_TOP, 13);
  // The folded menu card stands at the back.
  return grid.box(20, HIGH_TOP, 7, 9, 13, 2, (_x, _y, _z, u, v) => (
    u === 0 || u === 8 || v === 0 || v === 12 ? TEAL.colour
      : v > 8 ? CORAL.colour
      : v % 4 === 1 && u > 1 && u < 7 ? INK : PAPER));
}

/** Long table to share: trestles, a cross beam, thick boards and a striped runner woven for it. */
function longTable(look: ColourFinish): ArtGrid {
  const width = 104,
    depth = 38,
    grid = new ArtGrid(width, TABLE_TOP, depth),
    dark = tone(look.colour, 0.72);
  for (const x of [13, width - 17]) {
    grid
      .bar(x + 2, 0, 5, x + 2, TABLE_TOP - 4, depth - 9, 4, dark)
      .bar(x + 2, 0, depth - 6, x + 2, TABLE_TOP - 4, 8, 4, tone(dark, 0.9));
    grid.box(x - 1, TABLE_TOP - 6, 3, 6, 3, depth - 6, dark);
  }
  grid
    .box(15, 9, depth / 2 - 2, width - 30, 3, 4, tone(look.colour, 0.85))
    .box(12, 9, depth / 2 - 1, 3, 3, 2, BRASS)
    .box(width - 15, 9, depth / 2 - 1, 3, 3, 2, BRASS);
  grid
    .roundTop(0, TABLE_TOP - 3, 0, width, 3, depth, 3, (_x, y) => tone(look.colour, y === TABLE_TOP - 3 ? 0.72 : 1.05))
    .roundTop(1, TABLE_TOP - 1, 1, width - 2, 1, depth - 2, 2, wood(look.colour, 9));
  for (const x of [8, width - 10]) grid.box(x, TABLE_TOP - 1, 1, 2, 1, depth - 2, tone(look.colour, 0.78));
  return grid.box(16, TABLE_TOP - 1, 13, width - 32, 1, 12, (_x, _y, _z, u, _v, w) =>
    runnerPaint(Math.min(u, width - 33 - u), w),
  );
}

/** The runner: fringes and stripes at its ends, a dotted line along its sides. `u` counts from the nearer end. */
function runnerPaint(u: number, w: number): Rgb | null {
  if (u < 2) return w % 2 === 0 ? CREAM.colour : null;
  if (u === 4 || u === 5 || u === 9) return CORAL.colour;
  if (u === 7) return TEAL.colour;
  return (w === 1 || w === 10) && u % 3 === 0 ? CORAL.colour : w === 0 || w === 11 ? tone(CREAM.colour, 0.9) : CREAM.colour;
}

/** Folding steel table of a street kitchen: coloured tube legs, on its top a bowl of noodles with chopsticks and three sauces. */
function streetTable(look: ColourFinish): ArtGrid {
  const width = 44, depth = 30, grid = new ArtGrid(width, TABLE_TOP + 8, depth);
  for (const z of [3, depth - 5]) {
    grid.bar(5, 0, z + 1, width - 9, TABLE_TOP - 4, z + 1, 2, look.colour)
      .bar(width - 6, 0, z + 1, 8, TABLE_TOP - 4, z + 1, 2, tone(look.colour, 0.85));
  }
  grid.box(5, 5, 3, 2, 2, depth - 6, look.colour).box(width - 7, 5, 3, 2, 2, depth - 6, tone(look.colour, 0.85));
  grid.roundTop(0, TABLE_TOP - 3, 0, width, 3, depth, 2, (_x, y) => tone(STEEL, y === TABLE_TOP - 3 ? 0.6 : 1.1))
    .roundTop(2, TABLE_TOP - 1, 2, width - 4, 1, depth - 4, 1, STEEL);
  noodleBowl(grid, 13, TABLE_TOP, 16);
  [RED, rgb("#4fae3a"), MUSTARD.colour].forEach((sauce, i) => {
    oval(grid, 28 + i * 6, TABLE_TOP, 6.5, 3, 2.5, 5, PAPER);
    oval(grid, 28 + i * 6, TABLE_TOP + 4, 6.5, 2, 1.5, 1, sauce);
  });
  return grid;
}
/** White bowl with a blue line, noodles in it and two dark chopsticks across. Its middle stands at (x, z). */
function noodleBowl(grid: ArtGrid, x: number, y: number, z: number): void {
  oval(grid, x, y, z, 6, 5, 1, tone(PAPER, 0.8));
  oval(grid, x, y + 1, z, 9, 7.5, 2, PAPER);
  oval(grid, x, y + 3, z, 10, 8.5, 4, (_x, py) => (py === y + 4 ? NAVY.colour : PAPER));
  oval(grid, x, y + 6, z, 8.5, 7, 1, noodleWaves(rgb("#ffcf5a")));
  grid.box(x - 5, y + 7, z - 4, 4, 1, 3, rgb("#a8522c")).box(x + 1, y + 7, z - 3, 4, 1, 3, LEAF);
  for (const dz of [0, 3]) grid.bar(x - 2, y + 7, z + dz + 1, x + 17, y + 7, z + dz, 1, tone(WALNUT.colour, 0.8));
}

// ---------- the list

type Piece = {
  model: string; en: string; th: string; search: readonly string[]; size: ArtModelDef["size"]; looks: readonly ColourFinish[];
  category: ArtModelDef["category"]; use: { seat: number } | { top: number }; build: (look: ColourFinish) => ArtGrid;
};
const STEEL_COLOURS = [TEAL, CORAL, MUSTARD, MINT, NAVY, PEARL] as const, PLASTICS = [TOMATO, SKY, MINT, MUSTARD, ROSE] as const;
const PIECES: readonly Piece[] = [
  {
    model: "bar-stool-round",
    en: "Round bar stool",
    th: "เก้าอี้บาร์เบาะกลม",
    search: ["stool", "สตูล"],
    size: [16, BAR_SEAT, 16],
    looks: FABRICS,
    category: "seating",
    use: { seat: BAR_SEAT },
    build: roundBarStool,
  },
  {
    model: "bar-stool-diner",
    en: "Diner bar stool",
    th: "เก้าอี้บาร์ขาโครเมียม",
    search: ["stool", "chrome", "สตูล"],
    size: [16, 24, 16],
    looks: FABRICS,
    category: "seating",
    use: { seat: 24 },
    build: dinerStool,
  },
  {
    model: "bar-stool-back",
    en: "Bar chair with a back",
    th: "เก้าอี้บาร์มีพนักพิง",
    search: ["stool", "สตูล"],
    size: [18, 42, 15],
    looks: FABRICS,
    category: "seating",
    use: { seat: BAR_SEAT },
    build: backBarStool,
  },
  {
    model: "bar-stool-saddle",
    en: "Wooden saddle stool",
    th: "เก้าอี้บาร์ไม้ทรงอานม้า",
    search: ["stool", "สตูล", "ไม้"],
    size: [20, BAR_SEAT, 14],
    looks: WOODS,
    category: "seating",
    use: { seat: BAR_SEAT },
    build: saddleStool,
  },
  {
    model: "cafe-chair-ladder",
    en: "Café chair with cushion",
    th: "เก้าอี้คาเฟ่พร้อมเบาะ",
    search: ["wood", "ไม้"],
    size: [20, 36, 17],
    looks: FABRICS,
    category: "seating",
    use: { seat: SEAT },
    build: ladderChair,
  },
  {
    model: "cafe-chair-bentwood",
    en: "Bentwood chair",
    th: "เก้าอี้ไม้ดัด",
    search: ["café", "wood", "คาเฟ่", "หวาย"],
    size: [18, 36, 18],
    looks: WOODS,
    category: "seating",
    use: { seat: SEAT },
    build: bentwoodChair,
  },
  {
    model: "cafe-chair-steel",
    en: "Steel café chair",
    th: "เก้าอี้เหล็กคาเฟ่",
    search: ["metal", "industrial", "คาเฟ่"],
    size: [18, 32, 18],
    looks: STEEL_COLOURS,
    category: "seating",
    use: { seat: SEAT },
    build: steelChair,
  },
  {
    model: "cafe-chair-cane",
    en: "Woven street café chair",
    th: "เก้าอี้หวายสาน",
    search: ["bistro", "rattan", "คาเฟ่"],
    size: [19, 33, 18],
    looks: [TEAL, CORAL, NAVY, MUSTARD, ROSE],
    category: "seating",
    use: { seat: SEAT },
    build: caneChair,
  },
  {
    model: "plastic-stool",
    en: "Plastic stool",
    th: "เก้าอี้พลาสติกหัวโล้น",
    search: ["street food", "ร้านข้าวแกง"],
    size: [16, SEAT, 16],
    looks: PLASTICS,
    category: "seating",
    use: { seat: SEAT },
    build: plasticStool,
  },
  {
    model: "booth-bench",
    en: "Booth bench",
    th: "ที่นั่งบูธยาว",
    search: ["diner", "restaurant", "ร้านอาหาร"],
    size: [64, 41, 26],
    looks: FABRICS,
    category: "seating",
    use: { seat: SEAT },
    build: (look) => boothBench(64, look),
  },
  {
    model: "booth-table",
    en: "Booth table",
    th: "โต๊ะบูธ",
    search: ["diner", "restaurant", "ร้านอาหาร"],
    size: [44, 34, 32],
    looks: WOODS,
    category: "kitchen",
    use: { top: TABLE_TOP },
    build: boothTable,
  },
  {
    model: "cafe-table-round",
    en: "Round café table",
    th: "โต๊ะคาเฟ่กลม",
    search: ["wood", "ไม้"],
    size: [32, TABLE_TOP, 32],
    looks: WOODS,
    category: "kitchen",
    use: { top: TABLE_TOP },
    build: roundTable,
  },
  {
    model: "cafe-table-stone",
    en: "Bistro table with stone top",
    th: "โต๊ะกลมหน้าหินอ่อน",
    search: ["marble", "brass", "ทองเหลือง"],
    size: [30, TABLE_TOP + 7, 30],
    looks: [WHITE_MARBLE, PINK_MARBLE, GREEN_MARBLE, CONFETTI],
    category: "kitchen",
    use: { top: TABLE_TOP },
    build: stoneTable,
  },
  {
    model: "cafe-table-square",
    en: "Square café table",
    th: "โต๊ะคาเฟ่เหลี่ยม",
    search: ["wood", "ไม้"],
    size: [32, TABLE_TOP + 13, 32],
    looks: WOODS,
    category: "kitchen",
    use: { top: TABLE_TOP },
    build: squareTable,
  },
  {
    model: "cafe-table-cloth",
    en: "Table with checked cloth",
    th: "โต๊ะปูผ้าลายตาราง",
    search: ["flowers", "restaurant", "ดอกไม้", "ผ้าปูโต๊ะ"],
    size: [34, 36, 34],
    looks: [CORAL, TEAL, NAVY, MUSTARD, ROSE],
    category: "kitchen",
    use: { top: TABLE_TOP },
    build: clothTable,
  },
  {
    model: "cafe-table-high",
    en: "High table",
    th: "โต๊ะบาร์สูงทรงกลม",
    search: ["bar", "standing", "โต๊ะยืน"],
    size: [36, HIGH_TOP + 16, 36],
    looks: WOODS,
    category: "kitchen",
    use: { top: HIGH_TOP },
    build: highTable,
  },
  {
    model: "cafe-table-long",
    en: "Long shared table",
    th: "โต๊ะไม้ยาว",
    search: ["communal", "lunch", "โรงอาหาร"],
    size: [104, TABLE_TOP, 38],
    looks: WOODS,
    category: "kitchen",
    use: { top: TABLE_TOP },
    build: longTable,
  },
  {
    model: "street-table",
    en: "Folding steel table",
    th: "โต๊ะพับสเตนเลส",
    search: ["street food", "ร้านก๋วยเตี๋ยว"],
    size: [44, TABLE_TOP + 8, 30],
    looks: [TOMATO, SKY, MINT, MUSTARD],
    category: "kitchen",
    use: { top: TABLE_TOP },
    build: streetTable,
  },
];
export const KITCHEN_SEAT_MODELS: readonly ArtModelDef[] = PIECES.flatMap((piece) =>
  inFinishes(piece.looks, (look) => ({
    model: piece.model,
    category: piece.category,
    name: { en: piece.en, th: piece.th },
    search: piece.search,
    size: piece.size,
    solid: true,
    ...piece.use,
    build: () => piece.build(look),
  })),
);

