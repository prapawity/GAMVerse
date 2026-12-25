import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, HONEY, INK, METAL, MUSTARD, NAVY, PAPER, PLUM, ROSE, TEAL, rgb, tone, wood } from "../materials.js";
import {
  BRASS,
  BREAD,
  BUTTER,
  CRUST,
  ENAMELS,
  GLASS,
  GLASS_EDGE,
  MINT,
  PEARL,
  RED,
  SKY,
  STEEL,
  STEEL_DARK,
  STEEL_LOOK,
  ORANGE_AND_BUBBLES,
  ORANGE_COLOURS,
  coolingGrid,
  decal,
  drawFront,
  drawSide,
  enamel,
  oval,
  ringHandle,
  roofPicture,
  rounded,
  steam,
  type ColourFinish,
  type Palette,
} from "./kitchenParts.js";

// Fridges and kitchen machines.

const COFFEE: Rgb = rgb("#5b3524");
const chrome: ArtPaint = (_x, _y, _z, u) => tone(STEEL, u === 0 ? 1.25 : 0.85);

// ---------- fridges

const NOTE_COLOURS = [BUTTER.colour, rgb("#ffb3c1"), rgb("#bfe8c8"), SKY.colour] as const;
function note(grid: ArtGrid, x: number, y: number, z: number, colour: Rgb, magnet: Rgb): void {
  grid.box(x, y, z, 5, 7, 1, (_x, _y, _z, u, v) => (
    v === 6 && u > 0 && u < 4 ? magnet : (v === 3 || v === 1) && u > 0 && u < 4 ? tone(colour, 0.7) : colour
  ));
}

const CALENDAR = [
  "....m.m....",
  "rrrrrrrrrrr",
  "rwwrwrwwwrr",
  "wwwwwwwwwww",
  "wgwgwgwgwgw",
  "wwwwwwwwwww",
  "wgwgwcwgwgw",
  "wwwwwwwwwww",
  "wgwgwgwgwww",
  "wwwwwwwwwww",
] as const;
const CALENDAR_COLOURS: Palette = { m: MUSTARD.colour, r: CORAL.colour, w: PAPER, g: rgb("#a9afc4"), c: TEAL.colour };
/** Tall fridge with round shoulders, a freezer door on top and a fruit basket on its roof. */
function retroFridge(look: ColourFinish): ArtGrid {
  const width = 30, height = 62, front = 23, grid = new ArtGrid(width, 72, 26);
  for (const x of [3, 23]) for (const z of [3, 18]) grid.box(x, 0, z, 4, 2, 4, INK);
  grid.softBox(0, 1, 0, width, height, front, 3, enamel(look.colour, width, height));
  coolingGrid(grid, 5, 6, 20, 46);
  // A chrome belt runs around the seam between the two doors.
  for (const x of [0, width - 1]) grid.box(x, 41, 3, 1, 2, front - 5, (_x, y) => tone(STEEL, y === 42 ? 1.2 : 0.85));
  drawSide(grid, "left", 0, 25, 6, CALENDAR, CALENDAR_COLOURS);
  fridgeDoor(grid, 1, 5, front, 28, 37, look.colour);
  fridgeDoor(grid, 1, 43, front, 28, 18, look.colour);
  grid.box(4, 24, front + 1, 2, 13, 2, chrome).box(4, 45, front + 1, 2, 9, 2, chrome);
  drawFront(grid, 12, 49, front + 1, ["..g..", "ggggg", ".ggg.", ".g.g."], { g: BRASS });
  note(grid, 17, 29, front + 1, NOTE_COLOURS[look.id === ROSE.id ? 0 : 1], TEAL.colour);
  grid.box(12, 21, front + 1, 2, 2, 1, MUSTARD.colour).box(24, 23, front + 1, 2, 2, 1, CORAL.colour);
  return grid.add(fruitBasket(), 8, 63, 5);
}

function fridgeDoor(grid: ArtGrid, x: number, y: number, z: number, width: number, height: number, colour: Rgb): void {
  grid.softBox(x, y, z - 2, width, height, 3, 1, (_x, _y, _z, u, v) => {
    if (v === 0 || u === width - 1) return tone(colour, 0.78);
    if (v === height - 1 || u === 0) return tone(colour, 1.18);
    return u === width - 4 && v > 4 && v < height - 5 ? tone(colour, 1.14) : tone(colour, 1.03);
  });
}

function fruitBasket(): ArtGrid {
  const grid = new ArtGrid(15, 9, 12).roundTop(0, 0, 0, 15, 5, 12, 4, (x, y, z) =>
    tone(HONEY.colour, (x + z + y) % 3 === 0 ? 0.82 : 1.1),
  );
  const fruit: readonly [x: number, z: number, colour: Rgb][] = [
    [4, 4, rgb("#ff9f3f")], [10, 4, RED], [7, 8, rgb("#ffb03f")], [11.5, 8, rgb("#9ccb4e")],
  ];
  for (const [x, z, colour] of fruit) grid.ball(x, 6, z, 2.6, 2.6, 2.6, colour);
  return grid.set(10, 8, 4, COFFEE).set(4, 8, 4, TEAL.colour);
}

/** A family's fridge: two doors full of notes, a child's drawing and magnets. */
function doubleFridge(look: ColourFinish): ArtGrid {
  const width = 44,
    height = 66,
    front = 23,
    grid = new ArtGrid(width, 80, 26);
  grid
    .box(1, 0, 2, width - 2, 3, front - 3, INK)
    .softBox(0, 2, 0, width, height - 2, front, 2, enamel(look.colour, width, height));
  coolingGrid(grid, 8, 6, 28, 48);
  drawSide(grid, "left", 0, 38, 6, CALENDAR, CALENDAR_COLOURS);
  drawSide(grid, "right", width - 1, 41, 6, CHILD_DRAWING, DRAWING_COLOURS);
  for (const x of [0, 22]) {
    fridgeDoor(grid, x, 22, front, 22, 43, look.colour);
  }
  fridgeDoor(grid, 0, 3, front, width, 18, look.colour);
  grid
    .box(19, 34, front + 1, 2, 20, 2, chrome)
    .box(23, 34, front + 1, 2, 20, 2, chrome)
    .box(13, 15, front + 1, 18, 2, 2, (_x, _y, _z, _u, v) => tone(STEEL, v ? 1.2 : 0.8));
  waterDispenser(grid, 5, 34, front);
  drawFront(grid, 28, 41, front + 1, CHILD_DRAWING, DRAWING_COLOURS);
  note(grid, 28, 28, front + 1, NOTE_COLOURS[0], CORAL.colour);
  note(grid, 35, 30, front + 1, NOTE_COLOURS[1], TEAL.colour);
  drawFront(grid, 4, 57, front + 1, ["r.r...y..", "rrr..yyy.", ".r....y.."], { r: CORAL.colour, y: MUSTARD.colour });
  grid.add(cerealBox(CORAL.colour, MUSTARD.colour), 4, height, 6).add(cerealBox(TEAL.colour, ROSE.colour), 12, height, 7);
  return grid.add(fruitBasket(), 25, height, 7);
}

/** A cereal box with a bowl painted on it. */
function cerealBox(box: Rgb, grain: Rgb): ArtGrid {
  const grid = new ArtGrid(8, 14, 5).box(0, 0, 0, 8, 14, 5, (_x, _y, _z, u) => (u === 7 ? tone(box, 0.85) : box));
  drawFront(grid, 1, 2, 4, ["pppp..", "......", ".g.gg.", "gggggg", "pppppp", ".pppp."], { p: PAPER, g: grain });
  return grid.box(1, 13, 1, 6, 1, 1, tone(box, 0.7));
}
const DRAWING_COLOURS: Palette = {
  w: rgb("#fff1c4"), y: MUSTARD.colour, r: CORAL.colour, g: rgb("#74c763"), b: SKY.colour, k: INK, m: TEAL.colour,
};
const CHILD_DRAWING = [
  "wwwwwmwwwww",
  "wyywwwwwbbw",
  "wyywwrwwwww",
  "wwwwrrrwwww",
  "wbbrrrrrwww",
  "wwwwybywwkw",
  "wwwwyyywkkk",
  "wgggyyygggw",
  "wwwwwwwwwww",
];
function waterDispenser(grid: ArtGrid, x: number, y: number, z: number): void {
  grid.box(x, y, z, 11, 17, 1, INK)
    .box(x + 1, y + 1, z - 2, 9, 10, 3, null)
    .box(x + 1, y + 1, z - 2, 9, 10, 1, rgb("#6b6880"))
    .box(x + 1, y, z - 2, 9, 1, 3, STEEL_DARK);
  grid.box(x + 4, y + 8, z - 1, 3, 3, 1, STEEL).box(x + 4, y + 1, z - 1, 3, 4, 1, GLASS);
  grid.box(
    x + 1, y + 12, z, 9, 4, 1,
    (_x, _y, _z, u, v) => (v === 1 || v === 2 ? (u % 3 === 1 ? rgb("#8df2f0") : rgb("#2d5f8f")) : rgb("#2d5f8f")),
    ART_EFFECT.glow,
  );
}

const DRINKS = [CORAL.colour, MUSTARD.colour, rgb("#8bd36b"), SKY.colour, ROSE.colour, rgb("#ff9f3f"), PLUM.colour];
/** Shop fridge: lit shelves with bottles and cans behind a glass door. */
function drinksFridge(look: ColourFinish, doors: 1 | 2): ArtGrid {
  const width = doors === 1 ? 30 : 56,
    height = 66,
    front = 22,
    grid = new ArtGrid(width, height, 25);
  grid
    .box(1, 0, 2, width - 2, 2, front - 2, INK)
    .softBox(0, 1, 0, width, height - 1, front + 1, 2, enamel(look.colour, width, height));
  roofPlate(grid, width, height - 1, front, look.colour);
  roofPicture(grid, doors === 1 ? 15 : 17, height - 1, front / 2, "glass");
  if (doors === 2) roofPicture(grid, 39, height - 1, front / 2, "snowflake");
  coolingGrid(grid, 5, 8, width - 10, 44);
  for (const side of ["left", "right"] as const) {
    const x = side === "left" ? 0 : width - 1;
    grid.box(x, 13, 2, 1, 5, 19, tone(look.colour, 1.3)).box(x, 19, 2, 1, 2, 19, PAPER);
    drawSide(grid, side, x, 30, 2, ORANGE_AND_BUBBLES, ORANGE_COLOURS);
  }
  for (let door = 0; door < doors; door += 1) litShelves(grid, 3 + door * 26, 8, front, door);
  header(grid, 2, 54, front + 1, width - 4);
  grid.box(3, 3, front + 1, width - 6, 3, 1, (_x, _y, _z, u) => (u % 3 === 0 ? INK : tone(look.colour, 0.7)));
  return grid;
}

/** A raised plate on a roof, a little darker than its rim, for the picture that says what is inside. */
function roofPlate(grid: ArtGrid, width: number, y: number, depth: number, colour: Rgb): void {
  grid.box(3, y, 3, width - 6, 1, depth - 6, (_x, _y, _z, u, _v, w) =>
    u === 0 || w === 0 ? tone(colour, 0.7) : tone(colour, 0.86),
  );
}

function litShelves(grid: ArtGrid, x: number, y: number, front: number, seed: number): void {
  const width = 24,
    shelf = 11,
    deep = 6;
  grid.box(x, y, front, width, shelf * 4 + 1, 1, STEEL);
  grid
    .box(x + 1, y + 1, front - deep + 1, width - 2, shelf * 4 - 1, deep, null)
    .box(x + 1, y + 1, front - deep, width - 2, shelf * 4 - 1, 1, rgb("#e2f8ff"), ART_EFFECT.glow);
  for (let row = 0; row < 4; row += 1) {
    const floor = y + row * shelf;
    grid.box(x + 1, floor, front - deep + 1, width - 2, 1, deep, STEEL);
    for (let i = 0; i < 5; i += 1) {
      bottleOrCan(
        grid,
        x + 2 + i * 4 + (i > 2 ? 1 : 0),
        floor + 1,
        front - 3,
        row % 2 === 0,
        DRINKS[(i + row * 3 + seed * 2) % DRINKS.length]!,
      );
    }
  }
  grid.box(x + width - 3, y + 14, front + 1, 2, 16, 2, chrome);
  for (let i = 0; i < 9; i += 1) {
    grid
      .set(x + 4 + i, y + 26 + i, front, rgb("#ffffff"), ART_EFFECT.glow)
      .set(x + 5 + i, y + 26 + i, front, rgb("#ffffff"), ART_EFFECT.glow);
  }
}

function bottleOrCan(grid: ArtGrid, x: number, y: number, z: number, isBottle: boolean, colour: Rgb): void {
  if (!isBottle) {
    grid.box(x, y, z, 3, 6, 3, (_x, _y, _z, _u, v) => (v === 0 || v === 5 ? STEEL : v === 3 ? PAPER : colour), ART_EFFECT.glow);
    return;
  }
  grid.box(x, y, z, 3, 6, 3, (_x, _y, _z, _u, v) => (v === 2 || v === 3 ? PAPER : colour), ART_EFFECT.glow);
  grid.box(x + 1, y + 6, z + 1, 1, 3, 1, (_x, _y, _z, _u, v) => (v === 2 ? PAPER : colour), ART_EFFECT.glow);
}

/** The lit sign above the door: three bottles. */
function header(grid: ArtGrid, x: number, y: number, z: number, width: number): void {
  const middle = x + Math.floor(width / 2);
  grid.box(
    x, y, z, width, 9, 1,
    (_x, _y, _z, u, v) => (v === 0 || v === 8 || u === 0 || u === width - 1 ? tone(CREAM.colour, 0.9) : rgb("#fff3cf")),
    ART_EFFECT.glow,
  );
  for (const [left, colour] of [[middle - 11, SKY.colour], [middle - 3, rgb("#ff9f3f")], [middle + 5, CORAL.colour]] as const) {
    drawFront(grid, left, y + 1, z, ["..cc..", ".cccc.", "cwwwwc", "cwwwwc", "cccccc"], { c: colour, w: PAPER }, ART_EFFECT.glow);
  }
}

// ---------- on the worktop

/** Microwave with a big lit window: a bowl turns inside. */
function microwave(look: ColourFinish): ArtGrid {
  const w = 28,
    h = 18,
    front = 11,
    grid = new ArtGrid(w, h, front + 1);
  for (const x of [2, w - 5]) grid.box(x, 0, 2, 3, 1, 8, INK);
  grid.softBox(0, 1, 0, w, h - 1, front, 1, enamel(look.colour, w, h));
  grid.box(4, 4, 0, 14, 7, 1, (_x, _y, _z, _u, v) => (v % 2 === 0 ? tone(look.colour, 0.7) : look.colour));
  grid.box(1, 2, front, 20, 15, 1, INK).box(2, 3, front, 18, 13, 1, (_x, _y, _z, u, v) => bowlInMicrowave(u, v), ART_EFFECT.glow);
  return grid
    .box(22, 13, front, 5, 3, 1, rgb("#8df2d0"), ART_EFFECT.glow)
    .box(23, 8, front, 3, 3, 1, INK)
    .box(22, 3, front, 5, 3, 1, CORAL.colour);
}

function bowlInMicrowave(u: number, v: number): Rgb {
  const off = Math.abs(u - 8.5);
  if (v < 2) return rgb("#e08a3c");
  if (v < 8 && off < 2.5 + (v - 1) * 0.8) return v === 7 ? rgb("#ff8f4a") : TEAL.colour;
  return v > 8 && v < 12 && (off > 1 && off < 3) ? PAPER : rgb("#ffdf8a");
}

/** Toaster with two slices that have just popped up. */
function toaster(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(17, 15, 11);
  grid.box(1, 0, 1, 13, 1, 9, INK).softBox(0, 1, 0, 15, 9, 11, 2, enamel(look.colour, 15, 9));
  for (const z of [2, 7]) {
    grid.box(2, 9, z, 11, 1, 2, INK)
      .softBox(3, 5, z, 9, 10, 2, 1, (_x, _y, _z, u, v) => (
        u === 0 || u === 8 || v === 9 ? CRUST : v === 7 && u === 2 ? tone(BREAD, 1.3) : tone(BREAD, 1.1)
      ));
  }
  grid.box(15, 5, 4, 2, 2, 4, INK).box(3, 3, 10, 9, 1, 1, STEEL);
  return grid.box(11, 5, 10, 2, 2, 1, CORAL.colour);
}

/** Kettle that has just boiled: a round body, a lid with a knob, a bent spout and a high handle one can see through. */
function kettle(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(29, 25, 13), cx = 11, cz = 6.5, dark = tone(look.colour, 0.8);
  oval(grid, cx, 0, cz, 7, 5, 1, INK);
  oval(grid, cx, 1, cz, 9, 6.5, 8, rounded(look.colour, 18));
  oval(grid, cx, 9, cz, 7.5, 5.5, 3, rounded(tone(look.colour, 1.05), 15));
  oval(grid, cx, 12, cz, 4.5, 3.5, 1, dark);
  grid.softBox(cx - 2, 13, 5, 4, 3, 3, 1, BRASS);
  grid.bar(18, 3, 6, 23, 6, 6, 4, look.colour).bar(23, 6, 6, 25, 13, 6, 3, look.colour).box(24, 14, 5, 4, 1, 3, INK);
  // The handle stands high above the lid.
  for (const x of [2, 18]) grid.box(x, 9, 5, 2, 12, 3, INK);
  grid.softBox(1, 20, 5, 20, 3, 3, 1, HONEY.colour);
  steam(grid, 25, 17, 6, 8);
  return grid;
}

/** Rice cooker with its lid open at the back: a big heap of white rice, a scoop in it, one switch in front. */
function riceCooker(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(24, 26, 18),
    cx = 12,
    cz = 10,
    high = 12;
  oval(grid, cx, 0, cz, 8, 6, 1, INK);
  oval(grid, cx, 1, cz, 10, 7.5, high - 1, rounded(look.colour, 20));
  oval(grid, cx, high, cz, 10, 7.5, 1, STEEL);
  oval(grid, cx, high, cz, 8.6, 6, 1, tone(PAPER, 0.92));
  oval(grid, cx, high + 1, cz, 7, 4.6, 2, PAPER);
  for (const x of [0, 21]) grid.box(x, 6, 8, 3, 3, 5, INK);
  grid.softBox(3, high + 1, 0, 18, 13, 3, 3, (_x, _y, z, u, v) =>
    z === 2 && u > 2 && u < 15 && v > 2 && v < 11 ? STEEL : tone(look.colour, 1.08),
  );
  grid.bar(15, high + 2, 10, 20, high + 7, 9, 2, HONEY.colour);
  return grid.box(9, 3, 16, 6, 5, 2, PAPER).box(11, 4, 17, 2, 3, 1, RED);
}

/** Blender: a coloured foot with one round button, above it a tall glass of berry drink with a handle and a dark lid. */
function blender(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(22, 31, 13), berry = rgb("#ff6f93"), cx = 8;
  oval(grid, cx, 0, 6.5, 8, 6.5, 2, tone(look.colour, 0.75));
  oval(grid, cx, 2, 6.5, 7, 5.5, 6, rounded(look.colour, 14));
  grid.box(6, 3, 11, 4, 4, 1, PAPER).box(7, 4, 11, 2, 2, 1, RED);
  oval(grid, cx, 8, 6.5, 5, 4, 2, STEEL);
  oval(grid, cx, 10, 6.5, 7, 5.5, 12, rounded(berry, 14));
  oval(grid, cx, 22, 6.5, 7, 5.5, 4, (_x, _y, _z, u) => (u > 1 && u < 4 ? PAPER : GLASS));
  oval(grid, cx, 26, 6.5, 8, 6.5, 2, INK);
  oval(grid, cx, 28, 6.5, 4, 3, 3, look.colour);
  return ringHandle(grid, 14, 12, 6, 6, 12, GLASS_EDGE);
}

/** Stand mixer from the side: coloured foot, column and long head; its big wire whisk hangs over a wide steel bowl of cream. */
function mixer(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(36, 36, 20), dark = tone(look.colour, 0.72), wire = rgb("#f7f9fd"), cx = 24, cz = 11;
  grid.roundTop(0, 0, 1, 36, 3, 18, 5, dark).softBox(1, 3, 3, 9, 25, 10, 2, enamel(look.colour, 9, 25));
  grid.softBox(0, 26, 3, 34, 10, 10, 4, (_x, _y, _z, u, v) => (
    v < 2 ? dark : u === 28 || u === 29 ? STEEL : tone(look.colour, v > 6 ? 1.15 : 1)));
  oval(grid, cx, 3, cz, 6, 5, 2, STEEL_DARK);
  oval(grid, cx, 5, cz, 9.5, 7, 6, rounded(STEEL, 19));
  oval(grid, cx, 11, cz, 10.5, 8, 2, tone(STEEL, 1.3));
  oval(grid, cx, 12, cz, 9, 6.5, 1, rgb("#ff86b0"));
  // The whisk: three wires that spread and run together again on a dark shaft.
  grid.box(cx - 1, 22, 9, 3, 5, 3, INK).box(cx - 3, 20, 10, 7, 2, 2, wire);
  for (const x of [-4, 0, 4]) grid.box(cx + x, 13, 11, 1, 8, 2, wire);
  return grid;
}

/** Air fryer: a rounded box with a screen, its drawer pulled far out by a long handle and full of thick golden chips. */
function airFryer(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(26, 27, 31), chip = rgb("#ffc02e"), body = 15, front = body + 11;
  grid.roundTop(0, 0, 0, 26, 22, body, 5, enamel(look.colour, 26, 22))
    .roundTop(1, 22, 0, 24, 4, body - 1, 5, tone(look.colour, 1.08))
    .roundTop(4, 26, 2, 18, 1, body - 5, 4, tone(look.colour, 1.2));
  grid.box(6, 16, body, 14, 6, 1, INK).box(8, 18, body, 4, 3, 1, rgb("#ff9d3d"), ART_EFFECT.glow)
    .box(14, 18, body, 4, 3, 1, rgb("#7ff0c0"), ART_EFFECT.glow);
  // The dark hole the drawer came out of, the drawer itself and its long handle.
  grid.box(3, 1, body, 20, 12, 1, INK).box(3, 1, body + 1, 20, 9, 10, tone(INK, 1.15)).box(5, 5, body + 1, 16, 5, 8, null)
    .box(2, 0, front - 1, 22, 11, 2, look.colour).box(10, 4, front + 1, 6, 4, 4, INK);
  const chips: readonly [x: number, z: number, lean: number][] = [
    [6, 1, 2], [11, 1, -2], [15, 1, 2], [18, 2, -1], [7, 4, -2], [10, 4, 2], [15, 4, -2], [17, 5, 2], [8, 7, 2], [14, 7, 1],
  ];
  chips.forEach(([x, z, lean], i) => (
    grid.bar(x, 5, body + 1 + z, x + lean, 10 + (i % 3), body + 1 + z, 3, tone(chip, i % 2 ? 1.25 : 1))));
  return grid;
}

/** The big café coffee machine: cups warm on its roof, two coffees run into white cups. */
export function espressoMachine(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(32, 25, 20), inside = rgb("#5a2f38");
  for (const x of [2, 27]) for (const z of [2, 15]) grid.box(x, 0, z, 3, 1, 3, INK);
  grid.box(0, 1, 1, 32, 2, 19, STEEL).box(2, 2, 11, 28, 1, 8, (x) => (x % 2 === 0 ? STEEL_DARK : INK));
  grid.softBox(0, 3, 0, 32, 17, 11, 2, look.colour)
    .softBox(0, 13, 0, 32, 8, 17, 2, enamel(look.colour, 32, 8))
    .box(3, 5, 0, 26, 8, 1, (_x, _y, _z, _u, v) => (v % 3 === 0 ? tone(look.colour, 0.7) : tone(look.colour, 1.08)));
  grid.box(2, 4, 10, 28, 9, 1, inside);
  for (const x of [4, 13]) {
    grid.box(x, 10, 10, 7, 3, 7, METAL).box(x + 1, 9, 11, 5, 2, 4, STEEL_DARK).box(x + 2, 9, 15, 3, 2, 3, HONEY.colour);
    grid.box(x + 3, 6, 15, 1, 3, 1, COFFEE).cylinder(x + 3.5, 3, 16.5, 2.6, 3, PAPER).cylinder(x + 3.5, 5, 16.5, 1.6, 1, COFFEE);
  }
  grid.box(23, 6, 15, 1, 7, 1, STEEL)
    .cylinder(27, 3, 16, 2.8, 5, (x) => tone(STEEL, x === 25 ? 1.3 : 1))
    .cylinder(27, 7, 16, 1.8, 1, PAPER);
  grid.box(3, 15, 16, 4, 4, 1, (_x, _y, _z, u, v) => (u === 1 && v > 0 && v < 3 ? RED : PAPER))
    .box(10, 16, 16, 8, 2, 1, (_x, _y, _z, u) => (u % 3 === 2 ? null : LIT[Math.floor(u / 3)]!), ART_EFFECT.glow);
  drawFront(grid, 22, 14, 16, ["c.c.", "ccc.", "cccc", ".cc."], { c: CREAM.colour });
  grid.box(1, 21, 2, 30, 1, 14, (_x, _y, _z, u, _v, w) => (u === 0 || u === 29 || w === 0 || w === 13 ? STEEL : null));
  [PAPER, TEAL.colour, PAPER, MUSTARD.colour, CORAL.colour].forEach((colour, i) => cupOnRoof(
    grid, 5 + i * 5.5, 21, i % 2 === 0 ? 11 : 6, colour === look.colour ? NAVY.colour : colour,
  )
  );
  return grid;
}
const LIT = [rgb("#ffe08a"), rgb("#8df2d0"), rgb("#ff9d8b")];
function cupOnRoof(grid: ArtGrid, x: number, y: number, z: number, colour: Rgb): void {
  grid.cylinder(x, y, z, 2.6, 4, (_x, _y, _z, _u, v) => (v === 0 ? tone(colour, 0.85) : colour))
    .cylinder(x, y + 3, z, 1.6, 1, tone(colour, 0.6));
}

/**
 * Capsule machine: a slim body with a head that reaches out over a white cup, a water tank behind, three big capsules
 * beside it.
 */
function capsuleMachine(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(25, 24, 18),
    water = rgb("#9fdcf5");
  grid
    .roundTop(0, 0, 0, 15, 2, 18, 3, INK)
    .box(2, 2, 0, 11, 17, 3, water)
    .softBox(1, 2, 3, 13, 15, 5, 1, enamel(look.colour, 13, 15));
  grid
    .softBox(0, 14, 2, 15, 8, 13, 3, enamel(look.colour, 15, 8))
    .box(5, 22, 5, 5, 2, 6, STEEL)
    .box(5, 12, 10, 5, 2, 4, STEEL_DARK);
  grid.box(7, 8, 12, 1, 5, 1, COFFEE);
  oval(grid, 7.5, 2, 13, 4.5, 3.5, 6, PAPER);
  oval(grid, 7.5, 7, 13, 3.4, 2.4, 1, COFFEE);
  for (const [z, colour] of [
    [2, CORAL.colour], [7, BRASS], [12, TEAL.colour],
  ] as const) {
    oval(grid, 20, 0, z + 2.5, 4, 2.5, 4, colour);
    oval(grid, 20, 4, z + 2.5, 3, 1.5, 1, tone(colour, 1.35));
  }
  return grid;
}

/** Old hand grinder: a wide open funnel of big beans, a long crank with a knob, and a drawer full of ground coffee below. */
function coffeeGrinder(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(28, 38, 21), light = rgb("#a8683a"), timber = HONEY.colour, cx = 11, cz = 9;
  grid.roundTop(0, 0, 0, 22, 2, 18, 2, tone(timber, 0.7)).box(1, 2, 1, 20, 12, 16, wood(timber, 40))
    .roundTop(0, 14, 0, 22, 2, 18, 2, tone(timber, 1.1));
  // The drawer stands open in front.
  grid.box(4, 4, 17, 14, 7, 3, tone(timber, 0.8)).box(5, 6, 17, 12, 5, 2, rgb("#4a2a1b")).softBox(9, 5, 19, 4, 3, 2, 1, BRASS);
  oval(grid, cx, 16, cz, 5, 4, 2, BRASS);
  [6, 8, 9.5].forEach((half, i) => oval(grid, cx, 18 + i * 3, cz, half, half * 0.82, 3, look.colour));
  oval(grid, cx, 27, cz, 10.5, 8.6, 2, tone(look.colour, 1.25));
  oval(grid, cx, 27, cz, 9, 7.2, 2, COFFEE);
  for (const [x, z] of [[4, 6], [9, 3], [14, 5], [6, 11], [14, 11]] as const) {
    grid.roundTop(x, 29, z, 4, 1, 3, 1, light).box(x, 29, z + 1, 4, 1, 1, tone(COFFEE, 0.75));
  }
  // The crank: up from the middle, out to the right, a knob on its end.
  grid.box(10, 29, 8, 2, 5, 2, INK).box(10, 33, 8, 16, 2, 2, INK);
  return grid.softBox(23, 33, 6, 5, 5, 5, 2, RED);
}

/** Water cooler with a big bottle and a tube of paper cups. */
function waterCooler(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(20, 52, 16),
    left = 4,
    middle = left + 8;
  grid.box(left + 1, 0, 2, 14, 2, 12, INK).softBox(left, 1, 0, 16, 32, 15, 2, enamel(look.colour, 16, 32));
  grid
    .box(left + 2, 19, 13, 12, 10, 2, null)
    .box(left + 2, 19, 12, 12, 10, 1, rgb("#5e5a78"))
    .box(left + 2, 18, 14, 12, 2, 2, STEEL);
  grid
    .box(left + 3, 25, 13, 3, 3, 3, CORAL.colour)
    .box(left + 10, 25, 13, 3, 3, 3, SKY.colour)
    .box(left + 10, 20, 13, 3, 4, 2, PAPER);
  grid.box(left + 3, 5, 14, 10, 9, 1, (_x, _y, _z, u, v) =>
    v % 3 === 0 ? tone(look.colour, 0.72) : u === 0 ? tone(look.colour, 1.1) : look.colour,
  );
  grid.cylinder(middle, 33, 7.5, 3, 2, tone(SKY.colour, 0.8));
  grid.cylinder(middle, 35, 7.5, 7, 13, (x, y) =>
    x === middle - 5 && y > 37
      ? rgb("#e8f8ff")
      : y > 43
        ? rgb("#cdeeff")
        : y === 43
          ? rgb("#f4fdff")
          : (y - 35) % 4 === 0
            ? rgb("#64b9e8")
            : rgb("#86cff2"),
  );
  grid.cylinder(middle, 48, 7.5, 6, 2, rgb("#a9dff7")).cylinder(middle, 50, 7.5, 4, 2, rgb("#7fc4ea"));
  for (const [x, y] of [
    [middle - 2, 39], [middle + 2, 41], [middle + 1, 37],
  ] as const)
    grid.set(x, y, 14, rgb("#f4fdff"));
  return grid.cylinder(2, 14, 8, 2, 14, (_x, y) => (y % 3 === 0 ? tone(PAPER, 0.85) : PAPER)).box(3, 24, 7, 2, 2, 2, STEEL_DARK);
}

/** Bucket of ice: big clear cubes, the neck of a green bottle and one red can. */
function iceBucket(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(26, 25, 16),
    cx = 13,
    cz = 8,
    green = rgb("#4f9a62");
  oval(grid, cx, 0, cz, 7.5, 5.5, 4, rounded(tone(look.colour, 0.92), 15));
  oval(grid, cx, 4, cz, 9, 6.5, 6, rounded(look.colour, 18));
  oval(grid, cx, 10, cz, 10, 7.5, 2, tone(look.colour, 1.2));
  oval(grid, cx, 10, cz, 8.6, 6, 2, GLASS_EDGE);
  for (const x of [0, 22]) grid.box(x, 5, 6, 4, 5, 4, tone(look.colour, 0.7)).box(x + (x ? 0 : 2), 7, 6, 2, 1, 4, null);
  grid.bar(9, 10, 6, 6, 18, 4, 4, green).bar(6, 18, 4, 5, 23, 3, 2, BRASS);
  oval(grid, 18, 10, 5, 3, 2.5, 7, (_x, y) => (y > 15 || y === 11 ? STEEL : CORAL.colour));
  for (const [x, z] of [
    [6, 9], [11, 10], [16, 9], [12, 5],
  ] as const) {
    grid.softBox(x, 11, z, 4, 3, 4, 0, (_x, _y, _z, u, v, w) =>
      v === 2 && (u === 0 || w === 0) ? PAPER : v === 0 ? GLASS_EDGE : rgb("#dff6fc"),
    );
  }
  return grid;
}

/** Hot-water pot: tall and slim, a big push button on its lid, a dark spout near the top and a steaming cup below it. */
function waterBoiler(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(20, 37, 22), cx = 10, cz = 7, white = rgb("#fffaf2");
  oval(grid, cx, 0, cz, 8, 6, 3, look.colour);
  oval(grid, cx, 3, cz, 8.5, 6.5, 24, rounded(white, 17));
  oval(grid, cx, 27, cz, 9.5, 7, 6, rounded(look.colour, 19));
  oval(grid, cx, 33, cz, 7.5, 5.5, 2, tone(look.colour, 1.1));
  oval(grid, cx, 35, cz, 4.5, 3.5, 2, RED);
  // The spout: a dark beak that reaches over the cup.
  grid.box(8, 29, 12, 4, 3, 6, INK).box(8, 26, 15, 4, 3, 3, INK);
  grid.box(9, 9, 16, 2, 17, 1, rgb("#8fd8f5"));
  oval(grid, cx, 0, 17.5, 6, 4.5, 1, PAPER);
  oval(grid, cx, 1, 17.5, 4.5, 3.5, 7, tone(PAPER, 0.95));
  oval(grid, cx, 7, 17.5, 3.5, 2.5, 1, rgb("#c9702f"));
  for (const x of [0, 18]) grid.box(x, 24, 6, 2, 7, 3, INK);
  decal(grid, 3, 17, FLOWER_SIGN, { p: look.colour, y: MUSTARD.colour });
  return grid;
}
/** Two flowers beside the water jet, as on the pots in every office pantry. */
const FLOWER_SIGN = [
  ".pp...........", "pyyp......pp..", "pyyp.....pyyp.", ".pp......pyyp.", "..........pp..",
] as const;

type Machine = {
  model: string; en: string; th: string; search: readonly string[]; size: ArtModelDef["size"]; looks: readonly ColourFinish[];
  placed: Pick<ArtModelDef, "solid" | "small" | "light">; build: (look: ColourFinish) => ArtGrid;
};
const FLOOR = { solid: true } as const, WORKTOP = { small: true } as const;
const COOL_LIGHT = { solid: true, light: { radiusM: 1.4, colour: rgb("#dff4ff") } } as const;
const SMALL_ENAMELS = [CREAM, MINT, CORAL, SKY, ROSE, MUSTARD] as const;
const SHOP_LOOKS = [TEAL, CORAL, NAVY, MUSTARD, ROSE, PEARL] as const;
const MACHINES: readonly Machine[] = [
  {
    model: "fridge-retro",
    en: "Retro fridge",
    th: "ตู้เย็นย้อนยุค",
    search: ["refrigerator"],
    size: [30, 72, 26],
    looks: ENAMELS,
    placed: FLOOR,
    build: retroFridge,
  },
  {
    model: "fridge-double",
    en: "Family fridge with notes",
    th: "ตู้เย็นสองประตูติดแม่เหล็ก",
    search: ["refrigerator", "magnets", "แม่เหล็ก", "โน้ต"],
    size: [44, 80, 26],
    looks: [PEARL, STEEL_LOOK, CREAM, MINT, SKY],
    placed: FLOOR,
    build: doubleFridge,
  },
  {
    model: "fridge-drinks",
    en: "Drinks fridge",
    th: "ตู้แช่เครื่องดื่ม",
    search: ["refrigerator", "bottles", "ขวด"],
    size: [30, 66, 25],
    looks: SHOP_LOOKS,
    placed: COOL_LIGHT,
    build: (look) => drinksFridge(look, 1),
  },
  {
    model: "fridge-drinks-wide",
    en: "Wide drinks fridge",
    th: "ตู้แช่เครื่องดื่มสองบาน",
    search: ["refrigerator", "bottles", "ขวด"],
    size: [56, 66, 25],
    looks: SHOP_LOOKS,
    placed: COOL_LIGHT,
    build: (look) => drinksFridge(look, 2),
  },
  {
    model: "water-cooler",
    en: "Water cooler",
    th: "ตู้กดน้ำดื่ม",
    search: ["water", "น้ำดื่ม"],
    size: [20, 52, 16],
    looks: [PEARL, SKY, MINT, CORAL],
    placed: FLOOR,
    build: waterCooler,
  },
  {
    model: "microwave",
    en: "Microwave",
    th: "เตาไมโครเวฟ",
    search: ["oven"],
    size: [28, 18, 12],
    looks: [PEARL, ...SMALL_ENAMELS],
    placed: WORKTOP,
    build: microwave,
  },
  {
    model: "toaster",
    en: "Toaster",
    th: "เครื่องปิ้งขนมปัง",
    search: ["bread", "ขนมปัง"],
    size: [17, 15, 11],
    looks: SMALL_ENAMELS,
    placed: WORKTOP,
    build: toaster,
  },
  {
    model: "kettle",
    en: "Kettle",
    th: "กาต้มน้ำ",
    search: ["tea", "hot water", "น้ำร้อน"],
    size: [29, 25, 13],
    looks: SMALL_ENAMELS,
    placed: WORKTOP,
    build: kettle,
  },
  {
    model: "rice-cooker",
    en: "Rice cooker",
    th: "หม้อหุงข้าว",
    search: ["rice", "ข้าว"],
    size: [24, 26, 18],
    looks: SMALL_ENAMELS,
    placed: WORKTOP,
    build: riceCooker,
  },
  {
    model: "blender",
    en: "Blender",
    th: "เครื่องปั่น",
    search: ["smoothie", "น้ำปั่น"],
    size: [22, 31, 13],
    looks: SMALL_ENAMELS,
    placed: WORKTOP,
    build: blender,
  },
  {
    model: "stand-mixer",
    en: "Stand mixer",
    th: "เครื่องตีแป้ง",
    search: ["baking", "ทำขนม"],
    size: [36, 36, 20],
    looks: [CORAL, SKY, MINT, CREAM, ROSE, MUSTARD],
    placed: WORKTOP,
    build: mixer,
  },
  {
    model: "air-fryer",
    en: "Air fryer",
    th: "หม้อทอดไร้น้ำมัน",
    search: ["chips", "fries"],
    size: [26, 27, 31],
    looks: SMALL_ENAMELS,
    placed: WORKTOP,
    build: airFryer,
  },
  {
    model: "coffee-machine",
    en: "Big coffee machine",
    th: "เครื่องชงกาแฟสด",
    search: ["espresso", "coffee", "กาแฟ", "เอสเพรสโซ"],
    size: [32, 25, 20],
    looks: [CORAL, TEAL, CREAM, MUSTARD, ROSE, STEEL_LOOK],
    placed: WORKTOP,
    build: espressoMachine,
  },
  {
    model: "coffee-capsules",
    en: "Capsule coffee machine",
    th: "เครื่องชงกาแฟแคปซูล",
    search: ["espresso", "coffee", "กาแฟ"],
    size: [25, 24, 18],
    looks: SMALL_ENAMELS,
    placed: WORKTOP,
    build: capsuleMachine,
  },
  {
    model: "coffee-grinder",
    en: "Coffee grinder",
    th: "เครื่องบดกาแฟ",
    search: ["beans", "เมล็ดกาแฟ"],
    size: [28, 38, 21],
    looks: [CORAL, TEAL, CREAM, STEEL_LOOK],
    placed: WORKTOP,
    build: coffeeGrinder,
  },
  {
    model: "water-boiler",
    en: "Flowered hot-water pot",
    th: "กระติกน้ำร้อนลายดอก",
    search: ["tea", "instant noodles", "น้ำร้อน"],
    size: [20, 37, 22],
    looks: [ROSE, TEAL, CORAL, SKY],
    placed: WORKTOP,
    build: waterBoiler,
  },
  {
    model: "ice-bucket",
    en: "Ice bucket",
    th: "ถังน้ำแข็ง",
    search: ["ice", "bottles", "น้ำแข็ง", "ขวด"],
    size: [26, 25, 16],
    looks: [STEEL_LOOK, MUSTARD, ROSE],
    placed: WORKTOP,
    build: iceBucket,
  },
];

export const KITCHEN_MACHINE_MODELS: readonly ArtModelDef[] = MACHINES.flatMap((machine) =>
  inFinishes(machine.looks, (look) => ({
    model: machine.model,
    category: "kitchen",
    name: { en: machine.en, th: machine.th },
    search: machine.search,
    size: machine.size,
    ...machine.placed,
    build: () => machine.build(look),
  })),
);
