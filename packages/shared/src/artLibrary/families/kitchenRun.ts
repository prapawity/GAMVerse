import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, HONEY, INK, LAMP_LIGHT, MUSTARD, PAPER, TEAL, rgb, tone, wood } from "../materials.js";
import { pottedSprout } from "../smallThings.js";
import {
  BRASS, BREAD, CRUST, KITCHENS, OVEN_GLOW, RED, SKY, STEEL, STEEL_DARK, framed, grooved, handle, jar, knob, oval, plate, shaded,
  type KitchenFinish,
} from "./kitchenParts.js";
import { cookingPot, fryingPan } from "./kitchenCookware.js";

// Kitchen cabinets. All modules share depth and height, so they stand side by side as one kitchen.

export const RUN_DEPTH = 24, RUN_TOP = 33;
const KICK = 3, WORKTOP = 3, BODY = RUN_TOP - KICK - WORKTOP, DOOR_Z = 22, KNOB_Z = 23;
const OVEN_BLACK: Rgb = rgb("#40394f");

/** The body every module starts from: kick board, carcass with a boarded back, and the worktop. */
export function cabinet(width: number, look: KitchenFinish): ArtGrid {
  const grid = new ArtGrid(width, RUN_TOP, RUN_DEPTH);
  grid.box(0, 0, 2, width, KICK, 18, tone(look.colour, 0.45));
  grid.box(0, KICK, 1, width, BODY, 21, shaded(look.front, 0.7));
  grid.box(0, KICK, 1, width, BODY, 1, grooved(look.front, 6)).box(0, KICK, 0, width, 2, 1, shaded(look.front, 0.85));
  for (const x of [0, width - 1]) grid.box(x, KICK, 1, 1, BODY, 21, framed(21, BODY, look.front, 3, "side"));
  return grid.add(worktop(width, look.worktop), 0, RUN_TOP - WORKTOP, 0);
}

/** The slab on top, darker along its lower edge. */
export const worktop = (width: number, paint: ArtPaint) => new ArtGrid(width, WORKTOP, RUN_DEPTH)
  .box(0, 0, 0, width, WORKTOP, RUN_DEPTH, paint).box(0, 0, 0, width, 1, RUN_DEPTH, shaded(paint, 0.8));

function door(
  grid: ArtGrid,
  x: number,
  width: number,
  look: KitchenFinish,
  knobAt: "left" | "right",
  height = BODY,
  knobY = KICK + height - 8,
): void {
  grid.box(x, KICK, DOOR_Z, width, height, 1, framed(width, height, look.front));
  knob(grid, knobAt === "left" ? x + 1 : x + width - 3, knobY, KNOB_Z);
}

function drawer(grid: ArtGrid, x: number, y: number, width: number, height: number, look: KitchenFinish): void {
  grid.box(x, y, DOOR_Z, width, height, 1, framed(width, height, look.front, 2));
  handle(grid, x + Math.floor(width / 2) - 3, y + Math.floor(height / 2), KNOB_Z, 6);
}

function doorCounter(width: number, look: KitchenFinish): ArtGrid {
  const grid = cabinet(width, look),
    doors = width / 16,
    drawerHeight = 8;
  for (let i = 0; i < doors; i += 1) door(grid, i * 16, 16, look, i % 2 === 0 ? "right" : "left", BODY - drawerHeight);
  for (let x = 0; x < width; x += 32)
    drawer(grid, x, RUN_TOP - WORKTOP - drawerHeight, Math.min(32, width - x), drawerHeight, look);
  return grid;
}

function drawerCounter(look: KitchenFinish): ArtGrid {
  const grid = cabinet(32, look), heights = [10, 9, 8];
  let y = KICK;
  for (const height of heights) {
    drawer(grid, 0, y, 32, height, look);
    y += height;
  }
  return grid;
}

const CROCKERY = [TEAL.colour, CORAL.colour, MUSTARD.colour];
/** Open shelves with plates, bowls and a basket. */
function shelfCounter(look: KitchenFinish): ArtGrid {
  const grid = cabinet(32, look),
    depth = 15,
    back = DOOR_Z - depth + 1;
  grid.box(2, KICK + 2, back, 28, BODY - 4, depth, null).box(2, KICK + 2, back - 1, 28, BODY - 4, 1, shaded(look.front, 0.62));
  grid.box(0, KICK, DOOR_Z, 32, 2, 1, look.front).box(0, RUN_TOP - WORKTOP - 2, DOOR_Z, 32, 2, 1, look.front);
  grid.box(0, KICK, DOOR_Z, 2, BODY, 1, look.front).box(30, KICK, DOOR_Z, 2, BODY, 1, look.front);
  grid.box(2, 16, back, 28, 2, depth, shaded(look.worktop, 0.95));
  CROCKERY.forEach((colour, i) =>
    grid.roundTop(3, 18 + i * 2, 11, 11, 2, 11, 4, (_x, _y, _z, _u, v) => (v === 1 ? PAPER : colour)),
  );
  grid.add(jar(rgb("#d98c4a")), 16, 18, 14).add(jar(LEAF_TEA, TEAL.colour), 23, 18, 14);
  return grid
    .add(basket(16, 8, 12), 3, 5, 10)
    .cylinder(24.5, 5, 16, 4.5, 6, CORAL.colour)
    .cylinder(24.5, 11, 16, 2, 2, BRASS);
}
const LEAF_TEA = rgb("#8fae5d");

function basket(width: number, height: number, depth: number): ArtGrid {
  const weave: ArtPaint = (x, y, z) => tone(HONEY.colour, (x + z + (y >> 1) * 2) % 4 < 2 ? 1.12 : 0.86);
  return new ArtGrid(width, height, depth)
    .roundTop(0, 0, 0, width, height, depth, 2, weave)
    .roundTop(0, height - 1, 0, width, 1, depth, 2, tone(HONEY.colour, 1.15))
    .box(2, height - 2, 2, width - 4, 2, depth - 4, CREAM.colour);
}

const WATER = rgb("#8fd4ee"), FOAM = rgb("#eefaff");
/** Farmhouse sink with a tall tap, plates in the foam and a cloth over its edge. */
function sinkCounter(look: KitchenFinish): ArtGrid {
  const grid = new ArtGrid(48, 45, RUN_DEPTH).add(cabinet(48, look), 0, 0, 0), apron = 12;
  // The apron covers the top of the doors, so their knobs sit below it.
  const knobY = RUN_TOP - apron - 5;
  door(grid, 0, 24, look, "right", BODY, knobY);
  door(grid, 24, 24, look, "left", BODY, knobY);
  grid.softBox(8, RUN_TOP + 1 - apron, 6, 32, apron, 18, 1, (_x, _y, _z, _u, v) => tone(PAPER, v < 2 ? 0.84 : 1));
  grid.roundTop(10, RUN_TOP - 4, 8, 28, 5, 13, 2, null).roundTop(10, RUN_TOP - 5, 8, 28, 1, 13, 2, WATER);
  grid.add(plate(12, CORAL.colour), 12, RUN_TOP - 4, 8).add(plate(9, MUSTARD.colour), 16, RUN_TOP - 3, 12);
  for (const [x, z, size] of [[31, 12, 4], [35, 16, 3], [28, 17, 3], [11, 18, 3]] as const) {
    grid.ball(x, RUN_TOP - 4, z, size, 2, size - 1, FOAM);
  }
  tap(grid, 20, RUN_TOP, 5);
  soapAndSponge(grid, 1, RUN_TOP, 4);
  return grid.add(clothOverEdge(look.id === CORAL.id ? TEAL.colour : CORAL.colour), 29, RUN_TOP - 10, 20);
}

/** A checked cloth that lies on an edge and hangs down in front of it. */
function clothOverEdge(colour: Rgb): ArtGrid {
  const check: ArtPaint = (_x, y, z, u) => (
    u % 4 < 2 === (y + z) % 4 < 2 ? colour : u % 4 < 2 || (y + z) % 4 < 2 ? tone(colour, 1.3) : PAPER
  );
  return new ArtGrid(8, 12, 4).box(0, 11, 0, 8, 1, 4, check).box(0, 0, 3, 8, 11, 1, check);
}

/** A tap whose arch turns to the right, so that one sees its bow and the running water; one lever on its foot. */
function tap(grid: ArtGrid, x: number, y: number, z: number): void {
  const shine = tone(STEEL, 1.25),
    shade = tone(STEEL, 0.75);
  grid
    .roundTop(x - 3, y, z - 2, 9, 2, 5, 1, shade)
    .softBox(x, y + 2, z - 1, 3, 11, 3, 0, (_x, _y, _z, u) => (u === 2 ? shade : shine));
  grid
    .softBox(x, y + 11, z - 1, 13, 3, 3, 1, (_x, _y, _z, _u, v) => (v === 0 ? shade : shine))
    .box(x + 10, y + 7, z - 1, 3, 5, 3, shine);
  grid.box(x + 11, y - 3, z, 2, 10, 2, rgb("#d6f4ff")).box(x - 5, y + 4, z - 1, 5, 2, 3, CORAL.colour);
}

function soapAndSponge(grid: ArtGrid, x: number, y: number, z: number): void {
  const soap = rgb("#8bd07a");
  grid.roundTop(x, y, z, 5, 7, 4, 1, (_x, _y, _z, _u, v) => (v > 1 && v < 5 ? PAPER : soap))
    .box(x + 2, y + 7, z + 1, 2, 2, 2, CORAL.colour)
    .box(x + 2, y + 9, z + 1, 2, 1, 4, CORAL.colour);
  grid.roundTop(x, y, z + 8, 6, 3, 5, 1, (_x, _y, _z, _u, v) => (v === 2 ? rgb("#7cc36a") : MUSTARD.colour));
}

function burner(grid: ArtGrid, x: number, z: number, radius: number, y = RUN_TOP - 1): void {
  grid.cylinder(x, y, z, radius, 1, (px, _y, pz) => {
    const dx = Math.abs(px + 0.5 - x), dz = Math.abs(pz + 0.5 - z), far = Math.hypot(dx, dz);
    if (far < 1.6) return CORAL.colour;
    return dx < 1 || dz < 1 ? STEEL_DARK : far > radius - 1.2 ? STEEL_DARK : INK;
  });
}

/** Cooker: burners above, a glowing oven with a pie below. */
function stove(width: 32 | 48, look: KitchenFinish, cooking: boolean): ArtGrid {
  const height = cooking ? 49 : RUN_TOP, grid = new ArtGrid(width, height, RUN_DEPTH).add(cabinet(width, look), 0, 0, 0);
  grid.box(0, RUN_TOP - WORKTOP, 0, width, WORKTOP, RUN_DEPTH, (_x, _y, _z, _u, v) => tone(STEEL, v === 0 ? 0.8 : 1));
  grid.roundTop(1, RUN_TOP - 1, 1, width - 2, 1, 21, 1, OVEN_BLACK);
  const burnerX = width === 32 ? [9, 23] : [10, 24, 38];
  for (const x of burnerX) for (const z of [6.5, 16.5]) burner(grid, x, z, 4.6);
  knobRow(grid, width, look);
  oven(grid, 0, width === 32 ? 32 : 30, look);
  if (width === 48) {
    drawer(grid, 30, KICK, 18, 10, look);
    drawer(grid, 30, KICK + 10, 18, 10, look);
  }
  if (cooking) {
    grid.add(cookingPot(look.id === SKY.id ? MUSTARD.colour : SKY.colour, true), 2, RUN_TOP, 0)
      .add(fryingPan(true), width - 17, RUN_TOP, 7);
  }
  return grid;
}
const KNOB_ROW = 6, OVEN_HEIGHT = BODY - KNOB_ROW;
function knobRow(grid: ArtGrid, width: number, look: KitchenFinish): void {
  grid.box(0, KICK + OVEN_HEIGHT, DOOR_Z, width, KNOB_ROW, 1, shaded(look.front, 1.08));
  const count = width === 32 ? 4 : 6, gap = width / count;
  for (let i = 0; i < count; i += 1) {
    const x = Math.round(gap * (i + 0.5)) - 2;
    grid.box(x, KICK + OVEN_HEIGHT + 1, KNOB_Z, 4, 4, 1, (_x, _y, _z, u, v) => (
      (u === 0 || u === 3) && (v === 0 || v === 3) ? null : u > 0 && u < 3 && v > 1 ? CORAL.colour : PAPER
    ));
  }
}

function oven(grid: ArtGrid, x: number, width: number, look: KitchenFinish): void {
  const glass = width - 8, plain = 30;
  grid.box(x, KICK, DOOR_Z, width, OVEN_HEIGHT, 1, framed(width, OVEN_HEIGHT, look.front, plain));
  grid.roundTop(x + 3, KICK + 1, DOOR_Z, width - 6, 15, 1, 0, OVEN_BLACK);
  grid.box(x + 4, KICK + 2, DOOR_Z, glass, 13, 1, (_x, _y, _z, u, v) => pieInOven(u + 0.5 - glass / 2, v), ART_EFFECT.glow);
  handle(grid, x + 3, KICK + OVEN_HEIGHT - 4, KNOB_Z, width - 6, STEEL);
}

/** The lit inside of the oven: a pie on a rack. `u` counts from the middle. */
function pieInOven(u: number, v: number): Rgb {
  const across = Math.abs(u);
  if (v < 2) return rgb("#d9692f");
  if (v < 4) return across < 11 ? INK : rgb("#d9692f");
  if (v < 7 && across < 7 + (v - 4)) return v === 6 ? BREAD : Math.floor(u) % 3 === 0 ? tone(CRUST, 0.85) : CRUST;
  if (v < 10 && across < 8 - (v - 7) * 2) return Math.floor(u + 40) % 4 === 0 ? RED : v === 9 ? tone(BREAD, 1.2) : BREAD;
  return v > 10 ? rgb("#ffe08f") : OVEN_GLOW;
}

/** Built-in dishwasher: a steel front with a long handle and a wide window, behind it plates and a glass under running water. */
function dishwasher(look: KitchenFinish): ArtGrid {
  const grid = cabinet(32, look), windowY = KICK + 2;
  grid.box(0, KICK, DOOR_Z, 32, BODY, 1, look.front).box(1, KICK, DOOR_Z, 30, BODY - 1, 1, tone(STEEL, 1.15));
  grid.box(2, windowY, DOOR_Z, 28, 19, 1, INK)
    .box(3, windowY + 1, DOOR_Z, 26, 17, 1, (_x, _y, _z, u, v) => dishesInWindow(u, v * 0.75), ART_EFFECT.glow);
  return grid.box(5, KICK + BODY - 4, KNOB_Z, 22, 3, 1, (_x, _y, _z, _u, v) => tone(INK, v === 2 ? 1.25 : 1));
}

const WASH_WATER = rgb("#2f86b8"), DROP = rgb("#c9f1ff");
/** The window, 26 wide and 13 picture rows high: two large plates and a glass in a rack while water rains down. */
function dishesInWindow(u: number, row: number): Rgb {
  if (row < 1.5) return u % 4 === 1 ? tone(STEEL, 0.8) : STEEL;
  const inGlass = u > 19 && u < 25 && row < 9;
  if (inGlass) return u === 20 || u === 24 || row < 3 ? PAPER : rgb("#a9def2");
  for (const [middle, rim] of [[6, CORAL.colour], [13.5, MUSTARD.colour]] as const) {
    const far = Math.hypot(u - middle, row - 6);
    if (far < 5.6) return far > 4.4 ? rim : far > 2.6 ? PAPER : tone(PAPER, 0.88);
  }
  return (u + Math.floor(row) * 2) % 7 < 1.5 ? DROP : WASH_WATER;
}
const CORNER = 40;
/** Corner cabinet with a slanted door: joins a run on its right with a run that turns toward the viewer on its left. */
function corner(look: KitchenFinish): ArtGrid {
  const grid = new ArtGrid(CORNER, RUN_TOP, CORNER), slant = RUN_DEPTH + CORNER;
  const inside = (reach: number) => (u: number, _v: number, t: number) => u + t < reach && (u < CORNER && t < CORNER);
  grid.shape(2, 0, 2, CORNER - 2, KICK, CORNER - 2, (u, _v, t) => u + t < slant - 10, tone(look.colour, 0.45));
  grid.shape(1, KICK, 1, CORNER - 1, BODY, CORNER - 1, (u, _v, t) => u + t < slant - 4, slantedDoor(look));
  grid.box(0, KICK, 1, CORNER, BODY, 1, grooved(look.front, 6)).box(1, KICK, 0, 1, BODY, CORNER, grooved(look.front, 6, "side"));
  return grid.shape(0, RUN_TOP - WORKTOP, 0, CORNER, WORKTOP, CORNER, inside(slant - 1), (x, y, z, u, v, w) => {
    const colour = typeof look.worktop === "function" ? look.worktop(x, y, z, u, v, w) : look.worktop;
    return colour === null ? null : v === 0 ? tone(colour, 0.8) : colour;
  });
}

/** A door drawn across the steps of the slant; `across` runs along the slant from left to right. */
function slantedDoor(look: KitchenFinish): ArtPaint {
  const door = framed(16, BODY, look.front);
  return (x, y, z, u, v, w) => {
    const across = u - (RUN_DEPTH - 1);
    if (across < 0 || w < RUN_DEPTH - 2) return typeof look.front === "function" ? look.front(x, y, z, u, v, w) : look.front;
    if (v >= 18 && v < 21 && across >= 2 && across < 5) return BRASS;
    return typeof door === "function" ? door(x, y, z, across, v, 0) : door;
  };
}

const CABINET_HEIGHT = 26, CABINET_DEPTH = 10;
/** A wall cabinet; with glass doors one sees the cups inside. */
function wallCabinet(look: KitchenFinish, glass: boolean): ArtGrid {
  const grid = new ArtGrid(32, CABINET_HEIGHT, CABINET_DEPTH + 1), front = CABINET_DEPTH - 1;
  grid.box(0, 0, 0, 32, CABINET_HEIGHT - 2, front, look.front)
    .box(0, CABINET_HEIGHT - 2, 0, 32, 2, CABINET_DEPTH, shaded(look.front, 1.08));
  for (const x of [0, 16]) {
    grid.box(x, 0, front, 16, CABINET_HEIGHT - 2, 1, framed(16, CABINET_HEIGHT - 2, look.front));
    if (glass) glassDoor(grid, x + 3, front, look);
    knob(grid, x === 0 ? 13 : 17, 2, front + 1);
  }
  return grid;
}

/** An opening with a lit back, a shelf and crockery close behind the frame, so that it reads as glass. */
function glassDoor(grid: ArtGrid, x: number, front: number, look: KitchenFinish): void {
  const deep = 3,
    back = front - deep + 1,
    left = x < 16;
  grid
    .box(x, 3, back, 10, 18, deep, null)
    .box(x, 3, back - 1, 10, 18, 1, (_x, _y, _z, u, v) => ((u + v) % 11 < 2 ? rgb("#fff8df") : rgb("#ffe7b0")), ART_EFFECT.glow);
  grid.box(x, 11, back, 10, 2, deep, shaded(look.worktop, 0.95));
  const [first, second] = left ? [CORAL.colour, TEAL.colour] : [MUSTARD.colour, SKY.colour];
  grid
    .box(x + 1, 13, back, 3, 4, 2, first)
    .box(x + 5, 13, back, 3, 4, 2, second)
    .box(x + 8, 14, back, 1, 2, 1, second);
  if (left) for (let i = 0; i < 4; i += 1) grid.box(x + 1 + i * 2, 3, back, 1, 6, 2, i % 2 === 0 ? PAPER : TEAL.colour);
  else
    grid
      .box(x + 1, 3, back, 8, 2, 2, CORAL.colour)
      .box(x + 1, 5, back, 8, 1, 2, PAPER)
      .box(x + 2, 6, back, 6, 2, 2, MUSTARD.colour);
}

/** Cooker hood: a bell with a lamp below and a chimney to the ceiling. */
function hood(look: KitchenFinish): ArtGrid {
  const grid = new ArtGrid(32, 32, 18), rim = 6, stepHigh = 3;
  grid.box(0, 0, 0, 32, rim, 18, (_x, _y, _z, _u, v) => tone(STEEL, v === rim - 1 ? 1.25 : v === 0 ? 0.75 : 1));
  for (const x of [3, 24]) grid.box(x, 1, 17, 5, 4, 1, LAMP_LIGHT, ART_EFFECT.glow);
  grid.box(11, 1, 17, 10, 4, 1, (_x, _y, _z, u) => (u % 4 < 2 ? INK : STEEL));
  for (let step = 0; step < 4; step += 1) {
    grid.box(1 + step * 3, rim + step * stepHigh, 0, 30 - step * 6, stepHigh, 17 - step * 3, (_x, _y, _z, u) => (
      tone(look.colour, u < 2 ? 1.2 : u > 27 - step * 6 ? 0.8 : 1)
    ));
  }
  return grid.box(10, rim + 12, 0, 12, 14, 8, look.front).box(9, rim + 12, 0, 14, 3, 9, BRASS);
}

/** A counter in the middle of preparing lunch: board, bread, tomatoes, a pot of spoons and herbs. */
function prepCounter(look: KitchenFinish): ArtGrid {
  const grid = new ArtGrid(64, 57, RUN_DEPTH).add(doorCounter(64, look), 0, 0, 0), y = RUN_TOP;
  grid.roundTop(18, y, 6, 24, 1, 15, 2, wood(CREAM.colour, 5)).cylinder(21.5, y, 13, 1, 1, look.colour);
  grid.softBox(24, y + 1, 8, 11, 6, 6, 2, (x) => (x % 3 === 0 ? BREAD : CRUST))
    .box(36, y + 1, 8, 1, 5, 6, CREAM.colour)
    .box(38, y + 1, 8, 1, 4, 6, BREAD);
  for (const [x, z] of [[25, 17], [29, 16]] as const) grid.ball(x, y + 3, z, 2, 2, 2, RED).set(x, y + 4, z, TEAL.colour);
  grid.box(33, y + 1, 17, 6, 1, 1, STEEL).box(39, y + 1, 17, 3, 1, 1, INK);
  grid.add(utensilPot(), 1, y, 3).add(pottedSprout(CORAL.colour), 50, y, 4);
  return grid;
}

/** A pot with three big tools: a wooden spoon, a steel ladle and a red slice. */
export function utensilPot(): ArtGrid {
  const grid = new ArtGrid(17, 24, 11), pot = rgb("#fffaf2");
  grid.bar(6, 8, 4, 2, 16, 4, 2, HONEY.colour).bar(8, 8, 3, 8, 18, 2, 2, STEEL).bar(10, 8, 4, 13, 15, 4, 2, INK);
  oval(grid, 3, 15, 4.5, 3, 2, 7, HONEY.colour);
  grid.softBox(6, 18, 1, 6, 6, 4, 1, tone(STEEL, 1.15)).box(7, 20, 4, 3, 3, 1, tone(STEEL, 0.7));
  grid.softBox(12, 14, 3, 5, 8, 2, 0, RED).box(13, 16, 4, 1, 4, 1, tone(RED, 0.6)).box(15, 16, 4, 1, 4, 1, tone(RED, 0.6));
  oval(grid, 8, 0, 5.5, 5.5, 4.5, 11, (x, y) => (y > 3 && y < 7 ? TEAL.colour : tone(pot, x > 11 ? 0.84 : 1)));
  oval(grid, 8, 10, 5.5, 4.5, 3.5, 1, INK);
  return grid;
}

type Module = {
  model: string; en: string; th: string; search: readonly string[]; width: number; height?: number; freeTop?: boolean;
  build: (look: KitchenFinish) => ArtGrid
};
const MODULES: readonly Module[] = [
  {
    model: "kitchen-counter",
    en: "Kitchen counter",
    th: "เคาน์เตอร์ครัว",
    search: ["cabinet", "worktop", "ตู้ครัว"],
    width: 32,
    freeTop: true,
    build: (look) => doorCounter(32, look),
  },
  {
    model: "kitchen-counter-wide",
    en: "Wide kitchen counter",
    th: "เคาน์เตอร์ครัวยาว",
    search: ["cabinet", "worktop", "ตู้ครัว"],
    width: 64,
    freeTop: true,
    build: (look) => doorCounter(64, look),
  },
  {
    model: "kitchen-drawers",
    en: "Kitchen drawers",
    th: "ตู้ลิ้นชักครัว",
    search: ["cabinet", "counter", "ลิ้นชัก"],
    width: 32,
    freeTop: true,
    build: drawerCounter,
  },
  {
    model: "kitchen-shelves",
    en: "Counter with open shelves",
    th: "เคาน์เตอร์ครัวชั้นโล่ง",
    search: ["plates", "crockery", "จานชาม"],
    width: 32,
    freeTop: true,
    build: shelfCounter,
  },
  {
    model: "kitchen-sink",
    en: "Kitchen sink",
    th: "อ่างล้างจาน",
    search: ["tap", "washing up", "ก๊อกน้ำ", "ซิงก์"],
    width: 48,
    height: 45,
    build: sinkCounter,
  },
  {
    model: "kitchen-stove",
    en: "Cooker with oven",
    th: "เตาพร้อมเตาอบ",
    search: ["stove", "hob", "เตาไฟ"],
    width: 32,
    freeTop: true,
    build: (look) => stove(32, look, false),
  },
  {
    model: "kitchen-range",
    en: "Cooker in use",
    th: "เตาพร้อมหม้อและกระทะ",
    search: ["stove", "oven", "pan", "soup", "กระทะ", "หม้อ"],
    width: 48,
    height: 49,
    build: (look) => stove(48, look, true),
  },
  {
    model: "kitchen-dishwasher",
    en: "Dishwasher",
    th: "เครื่องล้างจาน",
    search: ["washing up"],
    width: 32,
    freeTop: true,
    build: dishwasher,
  },
  {
    model: "kitchen-prep",
    en: "Counter with bread and herbs",
    th: "เคาน์เตอร์เตรียมอาหาร",
    search: ["cooking", "chopping board", "เขียง", "ขนมปัง"],
    width: 64,
    height: 57,
    build: prepCounter,
  },
];

const WALL_PIECES = [
  {
    model: "kitchen-wall-cabinet", en: "Wall cabinet", th: "ตู้แขวนครัว", size: [32, CABINET_HEIGHT, CABINET_DEPTH + 1],
    build: (look: KitchenFinish) => wallCabinet(look, false),
  },
  {
    model: "kitchen-wall-cabinet-glass", en: "Wall cabinet with cups", th: "ตู้แขวนครัวบานกระจก",
    size: [32, CABINET_HEIGHT, CABINET_DEPTH + 1], build: (look: KitchenFinish) => wallCabinet(look, true),
  },
  { model: "kitchen-hood", en: "Cooker hood", th: "เครื่องดูดควัน", size: [32, 32, 18], build: hood },
] as const;

export const KITCHEN_RUN_MODELS: readonly ArtModelDef[] = [
  ...MODULES.flatMap((module) =>
    inFinishes(KITCHENS, (look) => ({
      model: module.model,
      category: "kitchen",
      name: { en: module.en, th: module.th },
      search: ["kitchen", "ครัว", ...module.search],
      size: [module.width, module.height ?? RUN_TOP, RUN_DEPTH],
      solid: true,
      ...(module.freeTop ? { top: RUN_TOP } : {}),
      build: () => module.build(look),
    })),
  ),
  ...inFinishes(KITCHENS, (look) => ({
    model: "kitchen-corner",
    category: "kitchen",
    name: { en: "Kitchen corner", th: "เคาน์เตอร์ครัวเข้ามุม" },
    search: ["cabinet", "ตู้เข้ามุม"],
    size: [CORNER, RUN_TOP, CORNER],
    solid: true,
    top: RUN_TOP,
    build: () => corner(look),
  })),
  ...WALL_PIECES.flatMap((piece) =>
    inFinishes(KITCHENS, (look) => ({
      model: piece.model,
      category: "kitchen",
      name: { en: piece.en, th: piece.th },
      search: ["cupboard", "ตู้ครัว"],
      size: piece.size,
      wall: 48,
      build: () => piece.build(look),
    })),
  ),
];
