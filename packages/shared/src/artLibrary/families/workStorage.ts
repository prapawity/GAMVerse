import { ART_EFFECT, ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, HONEY, INK, METAL, MOSS, MUSTARD, NAVY, PAPER, PLUM, ROSE, SLATE, TEAL, WOODS, noise, rgb, tone,
  wood } from "../materials.js";
import { pottedSprout } from "../smallThings.js";
import { drawer, fourCastors, frontPicture, panel, stickyNote, STICKY_NOTES, ownFinish } from "./workParts.js";
import { envelopes, magazineFile, paperStack } from "./workTabletop.js";

// Cupboards, shelves, lockers and boxes for the office.

const BLINK = ART_EFFECT.blink, GLOW = ART_EFFECT.glow;
const KRAFT = rgb("#e6b878"), BRASS = rgb("#e7b85a"), LINE = rgb("#b3bad0");
const BINDERS: readonly Rgb[] = [CORAL, NAVY, MUSTARD, TEAL, PLUM, ROSE, MOSS].map((finish) => finish.colour);

// ---------- things that fill shelves

const BINDER_H = 12;
/** A binder seen from its spine: a paper label above the ring to pull it out by. */
function binder(shelf: ArtGrid, x: number, y: number, z: number, colour: Rgb): void {
  shelf.box(x, y, z, 4, BINDER_H, 9, (_x, _y, depth, u) =>
    (u === 0 ? tone(colour, 1.14) : u === 3 ? tone(colour, 0.86) : depth === z + 8 ? colour : tone(colour, 0.92)));
  shelf.box(x + 1, y + 6, z + 8, 2, 5, 1, PAPER).box(x + 1, y + 8, z + 8, 2, 1, 1, LINE).box(x + 1, y + 2, z + 8, 2, 2, 1, INK);
}
/** The last binder of a row that has room leans against its neighbours. */
function leaningBinder(shelf: ArtGrid, x: number, y: number, z: number, colour: Rgb): void {
  for (let v = 0; v < BINDER_H - 1; v += 1) shelf.box(x + Math.round((BINDER_H - 2 - v) * 0.4), y + v, z, 4, 1, 9, v > 5 && v < 9
    ? (_x, _y, _z, u) => (u === 1 || u === 2 ? PAPER : colour) : colour);
}
/** Card box: a pale lid that stands out on all sides, below it a dark hole to put the hand in, and a white label. */
export function archiveBox(colour: Rgb, w = 20, h = 13, d = 17): ArtGrid {
  const box = new ArtGrid(w + 2, h, d + 2), side = tone(colour, 0.84), lid = tone(colour, 1.12), middle = Math.floor(w / 2) + 1,
    holeY = h - 8;
  box.box(1, 0, 1, w, h - 3, d, side).box(0, h - 4, 0, w + 2, 4, d + 2, lid).box(2, h - 1, 2, w - 2, 1, d - 2, colour);
  for (const z of [1, d]) box.box(middle - 4, holeY, z, 8, 3, 1, INK);
  return h < 16 ? box : box.box(middle - 5, 1, d, 10, holeY - 2, 1, PAPER).box(middle - 3, 2, d, 6, 1, 1, CORAL.colour);
}

// ---------- drawers and doors

const FILE_W = 28, FILE_D = 24, FILE_STEP = 13;
/** Steel filing cabinet with wide drawers. `open` pulls one drawer out by `pulled` cubes and shows the files in it. */
function filingCabinet(colour: Rgb, drawers: number, open: number, pulled: number): ArtGrid {
  const height = drawers * FILE_STEP + 4, cabinet = new ArtGrid(FILE_W, height, FILE_D + pulled + 1), light = tone(colour, 1.08);
  cabinet.box(1, 0, 1, FILE_W - 2, 2, FILE_D - 2, INK).roundTop(0, 2, 0, FILE_W, height - 2, FILE_D, 1,
    (_x, y) => (y < 4 ? tone(colour, 0.8) : colour));
  cabinet.box(4, 6, 0, FILE_W - 8, height - 10, 1, tone(colour, 0.9));
  for (let i = 0; i < drawers; i += 1) {
    const y = 3 + i * FILE_STEP, z = FILE_D - 1;
    if (i !== open) { drawer(cabinet, 2, y, z, FILE_W - 4, FILE_STEP - 1, light, METAL, PAPER); continue; }
    cabinet.box(3, y + 1, z - 6, FILE_W - 6, FILE_STEP - 3, 7, INK);
    openDrawer(cabinet, y, pulled, light);
  }
  return cabinet;
}
/** Two closed drawers with large handles. It is shallow, so that their fronts show more than its top; a plant stands on it. */
function lowFilingCabinet(colour: Rgb): ArtGrid {
  const depth = 18, height = 36, step = 16, cabinet = new ArtGrid(FILE_W, height + 11, depth + 2), light = tone(colour, 1.12);
  cabinet.box(1, 0, 1, FILE_W - 2, 2, depth - 2, INK).roundTop(0, 2, 0, FILE_W, height - 2, depth, 1, colour)
    .box(4, 6, 0, FILE_W - 8, 26, 1, tone(colour, 0.9));
  for (const y of [3, 3 + step]) {
    cabinet.box(1, y, depth - 1, FILE_W - 2, step - 1, 1, INK).box(2, y + 1, depth - 1, FILE_W - 4, step - 2, 1, light)
      .box(8, y + 9, depth - 1, 12, 4, 1, PAPER).box(10, y + 10, depth - 1, 8, 1, 1, LINE).box(8, y + 3, depth, 12, 3, 2, METAL);
  }
  return cabinet.add(pottedSprout(colour === CORAL.colour ? CREAM.colour : CORAL.colour, 1), 2, height, 3);
}
/** Four drawers, the third pulled out; a plant and forgotten papers on top. */
function tallFilingCabinet(colour: Rgb): ArtGrid {
  const cabinet = new ArtGrid(FILE_W, 67, FILE_D + 11).add(filingCabinet(colour, 4, 2, 10), 0, 0, 0);
  return cabinet.add(pottedSprout(colour === CORAL.colour ? CREAM.colour : CORAL.colour, 1), 1, 56, 3)
    .add(paperStack(2), 11, 56, 6);
}
function openDrawer(cabinet: ArtGrid, y: number, pulled: number, colour: Rgb): void {
  const z = FILE_D - 1, w = FILE_W - 4;
  cabinet.box(3, y, z, w - 2, FILE_STEP - 4, pulled, tone(colour, 0.75))
    .box(4, y + 1, z + 1, w - 4, FILE_STEP - 5, pulled - 1, INK);
  for (let file = 0; file < Math.floor(pulled / 3); file += 1) {
    const back = z + 1 + file * 3, tab = BINDERS[(file * 2) % BINDERS.length]!;
    cabinet.box(4, y + 1, back, w - 4, FILE_STEP - 3, 2, tone(MUSTARD.colour, 1.15))
      .box(5 + ((file * 7) % 15), y + FILE_STEP - 2, back, 6, 2, 2, tab);
  }
  drawer(cabinet, 2, y, z + pulled, w, FILE_STEP - 1, colour, METAL, PAPER);
}

/** Low chest of drawers on wheels, the kind that rolls under a desk. */
function rollingDrawers(colour: Rgb): ArtGrid {
  const chest = new ArtGrid(24, 22, 25), light = tone(colour, 1.08);
  fourCastors(chest, { x: 1, z: 1, w: 22, d: 22 }).roundTop(0, 3, 0, 24, 17, 24, 2, colour)
    .roundTop(0, 20, 0, 24, 2, 24, 2, wood(HONEY.colour, 9));
  for (const [y, h] of [[4, 7], [11, 4], [15, 4]] as const) drawer(chest, 2, y, 23, 20, h, light, BRASS);
  return stickyNote(chest, 16, 4, 24, STICKY_NOTES[1]!).box(5, 6, 0, 14, 10, 1, tone(colour, 0.9));
}

/** Tall cupboard with two doors; boxes and a roll of plans on top of it. */
function cupboard(colour: Rgb): ArtGrid {
  const cabinet = new ArtGrid(54, 74, 24), light = tone(colour, 1.07), dark = tone(colour, 0.8);
  cabinet.box(2, 0, 2, 50, 3, 18, INK).roundTop(0, 3, 0, 54, 57, 21, 1, colour)
    .roundTop(0, 58, 0, 54, 3, 23, 1, wood(HONEY.colour, 9)).box(4, 7, 0, 46, 48, 1, dark)
    .box(6, 9, 0, 42, 44, 1, tone(colour, 0.92));
  for (const x of [2, 27]) {
    cabinet.box(x, 5, 20, 25, 52, 2, panel(light, 25, 52)).box(x + 3, 32, 21, 19, 21, 1, dark)
      .box(x + 4, 33, 21, 17, 19, 1, colour).box(x + 3, 9, 21, 19, 20, 1, dark)
      .box(x + 4, 10, 21, 17, 18, 1, colour);
    for (const y of [12, 46]) cabinet.box(x === 2 ? 1 : 51, y, 20, 2, 4, 2, METAL);
  }
  cabinet.box(22, 27, 22, 2, 8, 2, BRASS).box(30, 27, 22, 2, 8, 2, BRASS).box(31, 23, 22, 1, 2, 1, INK);
  // A child's drawing taped to the left door.
  cabinet.box(7, 36, 22, 12, 13, 1, PAPER);
  frontPicture(cabinet, ["..y..c....", ".yyy.cc...", "..y.cccc..", "....hhhh..", "....hdhh..", "ggggggdggg"],
    { y: MUSTARD.colour, c: CORAL.colour, h: rgb("#8fb4ff"), d: INK, g: rgb("#7fd08f") }, 8, 38, 22);
  cabinet.box(12, 48, 22, 3, 2, 1, tone(MUSTARD.colour, 1.2));
  cabinet.add(archiveBox(KRAFT, 20, 13, 16), 3, 61, 1).add(archiveBox(TEAL.colour, 16, 10, 14), 29, 61, 3);
  return cabinet.bar(27, 72, 10, 49, 72, 13, 2, PAPER).box(37, 72, 10, 2, 2, 4, CORAL.colour);
}

// ---------- shelves

const SHELF_STEP = 15;
type Row = readonly (number | "box" | "plant" | "gap" | "lean" | "papers" | "globe" | "file")[];
/** What stands on each shelf, from left to right; numbers are binder colours. */
const SHELF_ROWS: readonly Row[] = [
  ["box", "gap", 0, 0, 4, "lean", "file"], [1, 1, 3, 3, "lean", "gap", "papers"], [2, 6, 2, 2, "gap", "globe", 5, 5],
    ["plant", 3, 3, 0, 0, 1, "lean", "gap", 4],
];
const FILL_WIDTH: Readonly<Record<string, number>> = { box: 17, plant: 10, gap: 3, lean: 10, papers: 18, globe: 16, file: 11 };
function fillShelf(shelf: ArtGrid, row: Row, y: number, z: number): void {
  let x = 4;
  for (const [i, thing] of row.entries()) {
    if (typeof thing === "number") { binder(shelf, x, y, z, BINDERS[thing]!); x += 5; continue; }
    if (thing === "box") shelf.add(archiveBox(KRAFT, 14, 11, 8), x - 1, y, z - 1);
    if (thing === "plant") shelf.add(pottedSprout(CREAM.colour, 1), x, y, z);
    if (thing === "lean") leaningBinder(shelf, x - 1, y, z, BINDERS[(i * 3 + y) % BINDERS.length]!);
    if (thing === "papers") shelf.add(paperStack(2), x, y, z - 2);
    if (thing === "globe") shelf.cylinder(x + 7, y, z + 5, 3, 1, HONEY.colour)
      .ball(x + 7, y + 6.5, z + 4.5, 5, 5, 4, (px, py) => (noise(px >> 1, py >> 1, 4) > 0.55 ? rgb("#7ec86a") : rgb("#5db7e8")));
    if (thing === "file") shelf.box(x, y, z, 10, 11, 9, CORAL.colour).box(x + 1, y + 2, z + 8, 8, 4, 1, PAPER)
      .box(x + 2, y + 4, z + 8, 5, 1, 1, LINE);
    x += FILL_WIDTH[thing]!;
  }
}
function binderShelf(colour: Rgb): ArtGrid {
  const rows = 4, w = 60, h = rows * SHELF_STEP + 5, shelf = new ArtGrid(w, h + 26, 18), side = wood(tone(colour, 0.94), 9, "y");
  shelf.box(0, 0, 0, w, h, 17, side).box(3, 3, 2, w - 6, h - 6, 16, null).box(3, 3, 1, w - 6, h - 6, 2, tone(colour, 0.58));
  shelf.box(2, 0, 16, w - 4, 2, 1, INK).roundTop(0, h - 3, 0, w, 3, 18, 1, wood(tone(colour, 1.05), 9));
  // Cross braces on the back, so that it may stand in the middle of a room.
  shelf.box(3, 3, 0, w - 6, h - 6, 1, wood(tone(colour, 0.86), 7, "y"));
  for (let row = 0; row < rows; row += 1) {
    const y = 3 + row * SHELF_STEP;
    if (row > 0) shelf.box(3, y - 2, 2, w - 6, 2, 15, wood(tone(colour, 1.05), 20));
    fillShelf(shelf, SHELF_ROWS[row]!, y, 6);
  }
  return shelf.add(pottedSprout(TEAL.colour, 1), 2, h, 4).add(archiveBox(CREAM.colour, 18, 12, 13), 14, h, 1)
    .add(magazineFile(CORAL.colour), 38, h, 4);
}
const BIG_BINDER = { w: 8, h: 22 } as const;
/** A thick binder: white label, and below it the round steel hole to pull it out by. No book has that. */
function bigBinder(shelf: ArtGrid, x: number, y: number, z: number, colour: Rgb): void {
  const { w, h } = BIG_BINDER;
  shelf.box(x, y, z, w, h, 11, (_x, _y, _z, u) => (u === 0 ? tone(colour, 1.18) : u === w - 1 ? tone(colour, 0.72) : colour));
  shelf.box(x + 2, y + 12, z + 10, 4, 7, 1, PAPER).box(x + 2, y + 15, z + 10, 4, 1, 1, LINE);
  shelf.shape(x + 1, y + 3, z + 10, 6, 7, 1, (u, v) => Math.hypot(u - 2.5, (v - 3) * 0.8) < 3.1, (_x, _y, _z, u, v) =>
    (Math.hypot(u - 2.5, (v - 3) * 0.8) < 1.7 ? INK : METAL));
}
/** Low shelf with one row of thick binders: far larger than the backs of books, so nobody takes it for a bookcase. */
function lowBinderShelf(colour: Rgb): ArtGrid {
  const w = 60, h = 34, shelf = new ArtGrid(w, h, 17), inside = { x: 3, y: 4, w: w - 6, h: h - 7 };
  shelf.box(0, 0, 0, w, h, 16, wood(tone(colour, 0.94), 9, "y")).box(inside.x, inside.y, 2, inside.w, inside.h, 15, null)
    .box(inside.x, inside.y, 1, inside.w, inside.h, 2, tone(colour, 0.45)).box(2, 0, 15, w - 4, 2, 1, INK)
    .roundTop(0, h - 3, 0, w, 3, 17, 1, wood(tone(colour, 1.05), 9));
  for (const [i, binderColour] of [CORAL, CORAL, NAVY, NAVY, MUSTARD, TEAL].entries())
    bigBinder(shelf, 4 + i * 9, inside.y, 4, binderColour.colour);
  return shelf;
}

const MAIL = { columns: 4, rows: 3, step: 15, low: 16 } as const;
/** Letter boxes for a whole team: large holes, a white envelope in most of them and a name tag below each. */
function mailShelf(colour: Rgb): ArtGrid {
  const w = MAIL.columns * MAIL.step + 2, height = MAIL.low + MAIL.rows * MAIL.step + 3, light = tone(colour, 1.1);
  const shelf = new ArtGrid(w, height + 11, 18);
  shelf.box(1, 0, 1, w - 2, 2, 14, INK).box(0, 2, 0, w, height - 4, 16, wood(tone(colour, 0.95), 9, "y"))
    .roundTop(0, height - 3, 0, w, 3, 17, 1, wood(light, 9));
  for (const x of [2, w / 2]) shelf.box(x, 3, 15, w / 2 - 2, 11, 2, panel(light, w / 2 - 2, 11))
    .box(x === 2 ? w / 2 - 6 : w / 2 + 4, 7, 17, 2, 4, 1, BRASS);
  for (let place = 0; place < MAIL.columns * MAIL.rows; place += 1) {
    const x = 2 + (place % MAIL.columns) * MAIL.step, y = MAIL.low + Math.floor(place / MAIL.columns) * MAIL.step;
    shelf.box(x, y, 6, MAIL.step - 2, MAIL.step - 3, 10, null).box(x, y, 5, MAIL.step - 2, MAIL.step - 3, 1, tone(colour, 0.42))
      .box(x + 3, y - 2, 15, 7, 2, 1, PAPER).box(x + 4, y - 2, 16, 5, 1, 1, tone(LINE, 0.8));
    letterBox(shelf, x, y, place);
  }
  shelf.box(6, 2, 0, w - 12, height - 10, 1, tone(colour, 0.86));
  // A parcel with a red ribbon and a plant wait on top.
  return shelf.box(20, height, 3, 17, 9, 11, KRAFT).box(27, height, 3, 3, 9, 11, CORAL.colour)
    .box(20, height + 8, 7, 17, 1, 3, CORAL.colour)
    .add(pottedSprout(CORAL.colour, 1), 46, height, 3);
}
const ENVELOPE = ["eeeeeeeeeee", "elwwwwwwwle", "ewlwwwwwlwe", "ewwlwwwlwwe", "ewwwlrlwwwe", "ewwwwrwwwwe", "eeeeeeeeeee"];
/** A white envelope that leans against the back of its hole, or a small parcel, or nothing yet: `place` decides. */
function letterBox(shelf: ArtGrid, x: number, y: number, place: number): void {
  if (place === 2 || place === 7) return;
  if (place === 9) { shelf.box(x + 2, y, 9, 9, 8, 6, KRAFT).box(x + 5, y, 9, 3, 8, 6, CORAL.colour); return; }
  shelf.box(x + 1, y, 13, 11, 9, 1, PAPER);
  frontPicture(shelf, ENVELOPE, { e: tone(PAPER, 0.8), w: PAPER, l: tone(LINE, 0.8), r: CORAL.colour }, x + 1, y, 14);
}

/** Trolley that brings the mail round. */
function mailCart(colour: Rgb): ArtGrid {
  const cart = new ArtGrid(48, 43, 26), frame = tone(METAL, 1.1);
  fourCastors(cart, { x: 5, z: 2, w: 38, d: 22 }).box(4, 3, 1, 40, 2, 24, frame).box(6, 5, 3, 36, 1, 20, wood(HONEY.colour, 9));
  for (const x of [4, 42]) for (const z of [1, 23]) cart.box(x, 5, z, 2, 26, 2, frame);
  cart.roundTop(3, 22, 0, 42, 12, 26, 2, colour).box(5, 24, 2, 38, 10, 22, null).box(5, 23, 2, 38, 1, 22, tone(colour, 0.6));
  frontPicture(cart, ["wwwwwwwwwwww", "wcwwwwwwwwcw", "wwccwwwwccww", "wwwwccccwwww", "wwwwwwwwwwww", "wwwwwwwwwwww"],
    { w: PAPER, c: CORAL.colour }, 18, 24, 25);
  for (let i = 0; i < 9; i += 1)
    cart.box(7 + i * 2, 24, 4, 1, 9 + (i % 3), 17,
    [PAPER, tone(MUSTARD.colour, 1.1), PAPER, rgb("#bcd9ff"), ROSE.colour][i % 5]!);
  cart.box(27, 24, 4, 14, 12, 16, KRAFT).box(33, 24, 4, 3, 12, 16, tone(KRAFT, 1.2)).box(28, 30, 19, 4, 3, 1, PAPER)
    .add(envelopes(), 27, 36, 5);
  cart.add(archiveBox(KRAFT, 16, 11, 15), 7, 6, 4).box(27, 6, 5, 13, 8, 14, CORAL.colour)
    .box(32, 6, 5, 3, 8, 14, tone(CREAM.colour, 1))
    .box(27, 9, 18, 13, 2, 1, CREAM.colour);
  for (const z of [3, 21]) cart.bar(44, 28, z + 1, 46, 40, z + 1, 2, frame);
  return cart.box(45, 40, 3, 3, 3, 20, INK);
}

// ---------- lockers, safe, boxes

/** Colours of a whole locker wall; a single colour paints all its doors in two shades. */
type LockerFinish = ArtFinish & { doors: readonly Rgb[] };
const shades = (finish: ArtFinish & { colour: Rgb }): LockerFinish => ({ id: finish.id, name: finish.name, swatch: finish.swatch,
  doors: [finish.colour, tone(finish.colour, 1.12), tone(finish.colour, 0.93)] });
const LOCKER_FINISHES: readonly LockerFinish[] = [{ id: "mix", name: { en: "all colours", th: "หลากสี" }, swatch: CORAL.colour,
  doors: [TEAL, CORAL, MUSTARD, PLUM, NAVY].map(({ colour }) => colour) }, ...[TEAL, CORAL, MUSTARD, NAVY, CREAM].map(shades)];
const LOCKER_CASE = rgb("#efe3d2");

const VENTS = ["vvvvvv", "......", "vvvvvv"];
function lockerDoor(wall: ArtGrid, x: number, y: number, z: number, w: number, h: number, colour: Rgb, number: number): void {
  wall.box(x, y, z, w, h, 2, panel(colour, w, h));
  frontPicture(wall, VENTS, { v: tone(colour, 0.66) }, x + 2, y + h - 7, z + 1);
  wall.box(x + w - 3, y + Math.floor(h / 2) - 2, z + 2, 1, 4, 1, METAL)
    .box(x + 2, y + Math.floor(h / 2) - 2, z + 1, 3, 2, 1, PAPER);
  if (number % 4 === 1) wall.box(x + 2, y + 2, z + 1, 3, 3, 1, number % 8 === 1 ? ROSE.colour : rgb("#ffd76a"));
  if (number % 5 === 3) wall.box(x + 5, y + 2, z + 1, 3, 3, 1, rgb("#8fd9c6"));
}
/** Fifteen small lockers. One was left open: a scarf hangs out of it. */
function lockerWall({ doors }: LockerFinish): ArtGrid {
  const columns = 5, step = 12, rowStep = 17, w = columns * step + 3, wall = new ArtGrid(w, 66, 27), open = 7, z = 15;
  wall.box(1, 0, 1, w - 2, 3, 14, INK).roundTop(0, 2, 0, w, 54, 17, 1, LOCKER_CASE)
    .box(4, 6, 0, w - 8, 46, 1, tone(LOCKER_CASE, 0.9));
  for (let i = 0; i < columns * 3; i += 1) {
    const x = 2 + (i % columns) * step, y = 4 + Math.floor(i / columns) * rowStep,
      colour = doors[(i * 2 + Math.floor(i / columns)) % doors.length]!;
    if (i !== open) { lockerDoor(wall, x, y, z, step - 1, rowStep - 1, colour, i); continue; }
    wall.box(x + 1, y + 1, 4, step - 3, rowStep - 3, 13, null)
      .box(x + 1, y + 1, 3, step - 3, rowStep - 3, 1, tone(LOCKER_CASE, 0.5));
    wall.box(x + 2, y + 1, 6, 7, 6, 9, NAVY.colour).box(x + 3, y + 7, 9, 5, 1, 3, tone(NAVY.colour, 1.3))
      .box(x, y, z + 2, 1, rowStep - 1, 10, colour)
      .box(x - 1, y + 4, z + 5, 1, 7, 5, tone(colour, 0.8));
    wall.box(x + 6, y - 5, z + 2, 3, 12, 2, (_x, high) => (high % 4 < 2 ? CORAL.colour : CREAM.colour));
  }
  wall.add(archiveBox(KRAFT, 18, 10, 12), 3, 56, 1)
    .ball(35, 61, 8, 5, 5, 5, (x, y, zz) => ((x + y + zz) % 7 === 0 ? tone(CORAL.colour, 0.7) : CORAL.colour));
  return wall.add(pottedSprout(TEAL.colour, 1), 50, 54, 3);
}
/** Four full-height lockers for coats, with a bench in front to tie one's shoes on. */
function tallLockers({ doors }: LockerFinish): ArtGrid {
  const wall = new ArtGrid(54, 82, 30), step = 13;
  wall.box(1, 0, 1, 52, 3, 14, INK).roundTop(0, 2, 0, 54, 66, 17, 1, LOCKER_CASE).box(4, 6, 0, 46, 56, 1, tone(LOCKER_CASE, 0.9))
    .roundTop(0, 67, 0, 54, 3, 18, 1, tone(LOCKER_CASE, 0.92));
  for (let i = 0; i < 4; i += 1) {
    const x = 1 + i * step, colour = doors[(i * 2) % doors.length]!;
    lockerDoor(wall, x, 5, 16, step, 60, colour, i * 3 + 1);
    frontPicture(wall, VENTS, { v: tone(colour, 0.66) }, x + 3, 8, 17);
    wall.box(x + 8, 28, 18, 3, 3, 1, BRASS);
  }
  frontPicture(wall, ["..r.r..", ".rrrrr.", "..rrr..", "...r..."], { r: doors.includes(CORAL.colour) ? PAPER : CORAL.colour }, 16,
    44, 17);
  // A sports bag and a rolled mat wait on top.
  wall.softBox(3, 70, 3, 25, 11, 12, 4, (x) => (x === 9 || x === 21 ? PAPER : NAVY.colour)).box(12, 80, 7, 7, 2, 1, INK)
    .box(12, 80, 11, 7, 2, 1, INK)
    .box(12, 73, 14, 7, 5, 1, tone(NAVY.colour, 1.25));
  wall.shape(34, 70, 2, 9, 9, 14, (u, v) => Math.hypot(u - 4, v - 4) < 4.7,
    (_x, _y, z, u, v) => (z === 5 || z === 12 ? CORAL.colour : Math.round(Math.hypot(u - 4, v - 4)) % 2 === 0 ? ROSE.colour
      : tone(ROSE.colour, 0.85)));
  for (const x of [6, 44]) wall.box(x, 0, 21, 4, 9, 7, INK);
  return wall.roundTop(1, 9, 20, 52, 3, 10, 2, wood(HONEY.colour, 5));
}

/** Safe with a spoked wheel, a lock that blinks and the piggy bank it guards. */
function safe(colour: Rgb): ArtGrid {
  const box = new ArtGrid(38, 47, 35), light = tone(colour, 1.14), dark = tone(colour, 0.72);
  for (const [x, z] of [[2, 2], [31, 2], [2, 25], [31, 25]] as const) box.box(x, 0, z, 5, 2, 5, INK);
  box.softBox(0, 2, 0, 38, 34, 32, 2, colour).box(4, 6, 0, 30, 26, 1, dark).box(3, 5, 31, 32, 28, 1, dark)
    .softBox(4, 6, 30, 30, 26, 3, 1, light)
    .box(6, 8, 32, 26, 22, 1, colour);
  for (const y of [9, 24]) box.box(2, y, 31, 3, 5, 2, METAL);
  for (const [x, y] of [[7, 9], [30, 9], [7, 28], [30, 28]] as const) box.box(x, y, 32, 1, 1, 1, METAL);
  box.shape(9, 10, 33, 15, 18, 1,
    (u, v) => { const r = Math.hypot(u - 7, (v - 8.5) * 0.85);
      return (r <= 7.3 && r > 5.2) || (r <= 5.4 && (Math.abs(u - 7) < 1 || Math.abs(v - 8.5) < 1)); },
    BRASS).box(14, 17, 33, 5, 4, 2, tone(BRASS, 1.2));
  box.box(26, 18, 33, 5, 9, 1, INK).box(27, 24, 33, 3, 2, 1, rgb("#8ff0d2"), GLOW)
    .box(27, 22, 33, 1, 1, 1, rgb("#ff6b6b"), BLINK);
  frontPicture(box, ["o.o", "o.o"], { o: PAPER }, 27, 19, 33);
  return box.add(piggyBank(), 11, 36, 8);
}
function piggyBank(): ArtGrid {
  const pig = new ArtGrid(17, 11, 14), pink = rgb("#ff9fb8"), dark = tone(pink, 0.8);
  for (const [x, z] of [[4, 3], [10, 3], [4, 9], [10, 9]] as const) pig.box(x, 0, z, 3, 2, 3, dark);
  pig.ball(8, 5.4, 7, 7, 4.6, 5.6, pink).box(12, 3, 9, 4, 4, 5, tone(pink, 1.1)).box(13, 4, 13, 1, 1, 1, dark)
    .box(15, 4, 13, 1, 1, 1, dark).box(11, 6, 12, 1, 2, 1, INK)
    .box(14, 7, 11, 1, 2, 1, INK);
  return pig.box(9, 9, 9, 2, 2, 2, dark).box(13, 8, 8, 2, 2, 2, dark).box(4, 9, 6, 5, 1, 1, dark).box(5, 9, 6, 3, 2, 1, BRASS);
}

/** Card boxes for files: two closed ones side by side, and on them an open one full of folders with coloured tabs. */
function archiveBoxes(colour: Rgb): ArtGrid {
  const pile = new ArtGrid(48, 35, 22), box = archiveBox(colour, 21, 18, 18), dark = tone(colour, 0.84);
  pile.add(box, 0, 0, 0).add(box, 25, 0, 2);
  // The open box: its files stand higher than its rim.
  pile.box(13, 18, 2, 24, 13, 16, dark).box(14, 19, 3, 22, 12, 14, INK).box(12, 28, 1, 26, 3, 1, tone(colour, 1.12))
    .box(12, 28, 17, 26, 3, 1, tone(colour, 1.12))
    .box(12, 28, 1, 1, 3, 17, tone(colour, 1.12)).box(37, 28, 1, 1, 3, 17, tone(colour, 1.12));
  for (const [i, tab] of [CORAL, TEAL, MUSTARD, NAVY].entries())
    pile.box(15, 19, 4 + i * 3, 20, 13, 2, i % 2 === 0 ? tone(PAPER, 0.9) : PAPER)
    .box(16 + ((i * 6) % 15), 32, 4 + i * 3, 5, 3, 2, tab.colour);
  return pile.box(21, 21, 17, 8, 3, 1, INK);
}

// ---------- the list

const STEELS = [TEAL, CREAM, CORAL, MUSTARD, NAVY, MOSS, SLATE] as const;
const BOXES = [ownFinish("kraft", "brown card", "กระดาษน้ำตาล", "#e6b878"), ownFinish("white", "white", "ขาว", "#f1ece4"), TEAL,
  ROSE] as const;

type Rest = Pick<ArtModelDef, "size"> & Partial<Pick<ArtModelDef, "top">>;
const stored = (model: string, en: string, th: string, search: readonly string[],
  rest: Rest) => ({ model, category: "storage" as const, name: { en, th }, search: ["storage", "เก็บของ", ...search], solid: true,
    ...rest });
const FILES = ["files", "documents", "แฟ้ม", "เอกสาร"];
export const STORAGE_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(STEELS, ({ colour }) =>
    ({ ...stored("filing-cabinet-2", "Filing cabinet with two drawers", "ตู้เอกสารสองลิ้นชัก", FILES,
    { size: [FILE_W, 47, 20], top: 36 }), build: () => lowFilingCabinet(colour) })),
  ...inFinishes(STEELS, ({ colour }) =>
    ({ ...stored("filing-cabinet-4", "Filing cabinet with four drawers", "ตู้เอกสารสี่ลิ้นชัก", FILES,
    { size: [FILE_W, 67, 35] }),
    build: () => tallFilingCabinet(colour) })),
  ...inFinishes(STEELS, ({ colour }) =>
    ({ ...stored("rolling-drawers", "Drawers on wheels", "ลิ้นชักมีล้อ", ["pedestal", "ใต้โต๊ะ"],
    { size: [24, 22, 25], top: 22 }),
    build: () => rollingDrawers(colour) })),
  ...inFinishes([TEAL, CREAM, NAVY, CORAL, MOSS, MUSTARD, PLUM], ({ colour }) =>
    ({ ...stored("cupboard-doors", "Storage cabinet with doors", "ตู้เก็บของบานเปิด",
    ["cupboard", "ตู้"], { size: [54, 74, 24] }), build: () => cupboard(colour) })),
  ...inFinishes(WOODS, ({ colour }) => ({ ...stored("shelf-binders", "Office shelf with binders", "ชั้นวางแฟ้มเอกสาร",
    [...FILES, "folders"], { size: [60, 91, 18] }),
    build: () => binderShelf(colour) })),
  ...inFinishes(WOODS, ({ colour }) =>
    ({ ...stored("shelf-binders-low", "Low office shelf with binders", "ชั้นวางแฟ้มเอกสารเตี้ย", [...FILES, "folders", "เตี้ย"],
    { size: [60, 34, 17], top: 34 }), build: () => lowBinderShelf(colour) })),
  ...inFinishes(WOODS, ({ colour }) =>
    ({ ...stored("mail-shelf", "Letter boxes for the team", "ชั้นช่องจดหมายประจำทีม", ["post", "pigeonholes", "จดหมาย"],
    { size: [62, 75, 18] }), build: () => mailShelf(colour) })),
  ...inFinishes([TEAL, NAVY, CORAL, MUSTARD], ({ colour }) =>
    ({ ...stored("mail-cart", "Mail trolley", "รถเข็นจดหมาย", ["post", "delivery", "พัสดุ", "ไปรษณีย์"],
    { size: [48, 43, 26] }), build: () => mailCart(colour) })),
  ...inFinishes(LOCKER_FINISHES,
    (finish) => ({ ...stored("lockers", "Lockers", "ตู้ล็อกเกอร์", ["doors", "personal", "ของส่วนตัว"], { size: [63, 66, 27] }),
      build: () => lockerWall(finish) })),
  ...inFinishes(LOCKER_FINISHES, (finish) =>
    ({ ...stored("lockers-tall", "Tall lockers with a bench", "ล็อกเกอร์สูงมีม้านั่ง", ["wardrobe", "gym", "เปลี่ยนเสื้อผ้า"],
    { size: [54, 82, 30] }), build: () => tallLockers(finish) })),
  ...inFinishes([SLATE, MOSS, NAVY, CORAL], ({ colour }) =>
    ({ ...stored("safe", "Safe with a piggy bank", "ตู้เซฟกับกระปุกหมู", ["money", "lock", "เงิน", "นิรภัย"],
    { size: [38, 47, 35] }), build: () => safe(colour) })),
  ...inFinishes(BOXES, ({ colour }) =>
    ({ ...stored("archive-boxes", "Archive boxes", "กล่องเก็บเอกสาร", [...FILES, "moving", "กล่อง"], { size: [48, 35, 22] }),
    build: () => archiveBoxes(colour) })),
];
