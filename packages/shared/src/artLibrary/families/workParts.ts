import type { ArtEffect, ArtGrid, ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import type { ArtFinish } from "../artModelTypes.js";
import { INK, METAL, RUBBER, rgb, tone } from "../materials.js";

// Parts and paints that several pieces of work furniture share: pictures and tiny letters, legs, castors, drawers.

/** One colour per letter of a picture. Letters that are not listed (such as ".") leave the surface as it is. */
export type Palette = Readonly<Record<string, Rgb>>;

/**
 * The 2D view shows three of every four cube rows of an upright face, because height is drawn shorter than depth.
 * A picture painted through this table comes out there pixel for pixel, and only slightly taller in 3D.
 */
const SHOWN_ROW = [0, 1, 1, 2] as const;
export const shownRow = (y: number): number => Math.floor(y / 4) * 3 + SHOWN_ROW[y % 4]!;

/**
 * Paints a picture on an upright face that looks to the viewer. Rows run from top to bottom, (x, y) is the lower left.
 * `standsAt` is the height at which the whole part will stand later, on a desk for example: small faces need every row.
 */
export function frontPicture(grid: ArtGrid, rows: readonly string[], palette: Palette, x: number, y: number, z: number,
  effect: ArtEffect = 0,
  standsAt = 0): ArtGrid {
  const rowAt = (cube: number) => shownRow(cube + standsAt) - shownRow(y + standsAt);
  for (let cube = y; rowAt(cube) < rows.length; cube += 1) {
    const row = rows[rows.length - 1 - rowAt(cube)]!;
    paintRow(row, palette, (column, colour) => grid.set(x + column, cube, z, colour, effect));
  }
  return grid;
}

/** Paints a picture on a surface seen from above. Rows run from back to front, (x, z) is the back left corner. */
export function topPicture(grid: ArtGrid, rows: readonly string[], palette: Palette, x: number, y: number, z: number,
  effect: ArtEffect = 0): ArtGrid {
  rows.forEach((row, line) => paintRow(row, palette, (column, colour) => grid.set(x + column, y, z + line, colour, effect)));
  return grid;
}

function paintRow(row: string, palette: Palette, paint: (column: number, colour: Rgb) => void): void {
  [...row].forEach((letter, column) => {
    const colour = palette[letter];
    if (colour !== undefined) paint(column, colour);
  });
}

/** Letters three pixels wide and five high, for the few signs that need a word. */
const LETTERS: Readonly<Record<string, readonly string[]>> = {
  A: [".#.", "#.#", "###", "#.#", "#.#"], B: ["##.", "#.#", "##.", "#.#", "##."], C: [".##", "#..", "#..", "#..", ".##"],
  D: ["##.", "#.#", "#.#", "#.#", "##."], E: ["###", "#..", "##.", "#..", "###"], F: ["###", "#..", "##.", "#..", "#.."],
  G: [".##", "#..", "#.#", "#.#", ".##"], H: ["#.#", "#.#", "###", "#.#", "#.#"], I: ["###", ".#.", ".#.", ".#.", "###"],
  K: ["#.#", "#.#", "##.", "#.#", "#.#"], L: ["#..", "#..", "#..", "#..", "###"], N: ["##.", "#.#", "#.#", "#.#", "#.#"],
  O: ["###", "#.#", "#.#", "#.#", "###"], P: ["##.", "#.#", "##.", "#..", "#.."], S: [".##", "#..", ".#.", "..#", "##."],
  T: ["###", ".#.", ".#.", ".#.", ".#."], U: ["#.#", "#.#", "#.#", "#.#", "###"], Y: ["#.#", "#.#", ".#.", ".#.", ".#."],
  "!": ["#", "#", "#", ".", "#"], "?": ["##.", "..#", ".#.", "...", ".#."],
  1: [".#.", "##.", ".#.", ".#.", "###"], 2: ["##.", "..#", ".#.", "#..", "###"], 3: ["##.", "..#", ".#.", "..#", "##."],
  5: ["###", "#..", "##.", "..#", "##."],
};
/** The rows of a word, "#" where a letter is, ready for frontPicture and topPicture. */
export const word = (text: string): string[] =>
  [0, 1, 2, 3, 4].map((row) => [...text].map((letter) => LETTERS[letter]![row]!).join("."));

/** A door, drawer or lid front: a dark joint around it and light along its upper edge. */
export const panel = (colour: Rgb, w: number, h: number): ArtPaint => (_x, _y, _z, u, v) => {
  if (u === 0 || u === w - 1 || v === 0) return tone(colour, 0.8);
  return v >= h - 2 ? tone(colour, 1.14) : colour;
};

/** A drawer front with a wide handle and, for files, a paper label above it. */
export function drawer(grid: ArtGrid, x: number, y: number, z: number, w: number, h: number, colour: Rgb, handle: Rgb = METAL,
  label?: Rgb): ArtGrid {
  grid.box(x, y, z, w, h, 1, panel(colour, w, h));
  const middle = x + Math.floor(w / 2), grip = Math.max(3, Math.floor(w / 3)), low = y + Math.floor(h / 2) - 1;
  if (label !== undefined) grid.box(middle - 2, low + 3, z, 5, 2, 1, label);
  return grid.box(middle - Math.floor(grip / 2), low, z + 1, grip, 2, 1, handle);
}

export type Ground = { x: number; z: number; w: number; d: number };
/** Four upright legs in the corners of a piece of ground. */
export function fourLegs(grid: ArtGrid, { x, z, w, d }: Ground, height: number, thick: number, paint: ArtPaint, y = 0): ArtGrid {
  for (const left of [x, x + w - thick]) for (const back of [z, z + d - thick])
    grid.box(left, y, back, thick, height, thick, paint);
  return grid;
}

/** A small wheel under furniture that rolls, three cubes high. */
export const castor = (grid: ArtGrid, x: number, z: number): ArtGrid => grid.box(x, 0, z, 3, 2, 3, RUBBER)
  .box(x, 2, z, 3, 1, 3, METAL)
  .box(x + 1, 0, z + 1, 1, 1, 2, INK);
export function fourCastors(grid: ArtGrid, { x, z, w, d }: Ground): ArtGrid {
  for (const left of [x, x + w - 3]) for (const back of [z, z + d - 3]) castor(grid, left, back);
  return grid;
}

const FOOT_ARMS = 5;
/** The star foot of a swivel chair: five arms, each on its own castor, one of them pointing to the front. */
export function starFoot(grid: ArtGrid, cx: number, cz: number, reach: number, colour: Rgb = METAL): ArtGrid {
  for (let arm = 0; arm < FOOT_ARMS; arm += 1) {
    const angle = Math.PI / 2 + (arm * Math.PI * 2) / FOOT_ARMS, x = cx + Math.cos(angle) * reach,
      z = cz + Math.sin(angle) * reach;
    grid.bar(cx, 2, cz, x, 1, z, 2, colour).box(Math.round(x - 1.5), 0, Math.round(z - 1.5), 3, 2, 3, RUBBER);
  }
  return grid.cylinder(cx, 2, cz, 3, 2, tone(colour, 1.15));
}

/** The rolling base of trolleys and boards: two feet front to back, each on two wheels. */
export function rollingFeet(grid: ArtGrid, columns: readonly number[], depth: number, colour: Rgb = METAL): ArtGrid {
  for (const x of columns) {
    grid.box(x, 2, 1, 3, 2, depth - 2, colour);
    for (const z of [0, depth - 3]) grid.box(x, 0, z, 3, 2, 3, RUBBER).box(x, 2, z, 3, 1, 3, tone(colour, 0.85));
  }
  return grid;
}

export const STICKY_NOTES: readonly Rgb[] = ["#ffd56b", "#ff9fb2", "#8fd9c6", "#a9b8ff", "#ffb27a"].map(rgb);
/** A sticky note on an upright face, with two lines of writing and a lifted lower corner. */
export function stickyNote(grid: ArtGrid, x: number, y: number, z: number, colour: Rgb): ArtGrid {
  const ink = tone(colour, 0.68);
  return frontPicture(grid, ["ooooo", "o---o", "ooooo", "o--oo", "ooooc"], { o: colour, "-": ink, c: tone(colour, 0.85) }, x, y,
    z);
}

/** True on a flat ring: `du` and `dv` are the distances from its middle, in cubes. */
export function inRing(du: number, dv: number, inner: number, outer: number): boolean {
  const distance = Math.hypot(du, dv);
  return distance > inner && distance <= outer;
}

/**
 * An upright drum with an oval ground, wider than it is deep. The 2D view adds depth to height, so a round thing looks
 * round there when its depth is about 0.8 of its width.
 */
export function oval(grid: ArtGrid, cx: number, y: number, cz: number, rx: number, rz: number, height: number, paint: ArtPaint,
  effect: ArtEffect = 0): ArtGrid {
  const x = Math.floor(cx - rx), z = Math.floor(cz - rz);
  return grid.shape(x, y, z, Math.ceil(rx * 2) + 1, height, Math.ceil(rz * 2) + 1,
    (u, _v, t) => ((x + u + 0.5 - cx) / rx) ** 2 + ((z + t + 0.5 - cz) / rz) ** 2 <= 1, paint, effect);
}

/** Two pointed ears with pink inside, which stand up over a cat's head. (x, y, z) is the left foot of the left ear. */
export function catEars(grid: ArtGrid, x: number, y: number, z: number, headWidth: number, fur: Rgb): ArtGrid {
  const inside = rgb("#ff9fb0"), right = x + headWidth - 4;
  for (const [row, width] of [4, 3, 3, 2, 1].entries()) grid.box(x, y + row, z, width, 1, 2, fur)
    .box(right + 4 - width, y + row, z, width, 1, 2, fur);
  return grid.box(x + 1, y, z + 1, 1, 3, 1, inside).box(right + 2, y, z + 1, 1, 3, 1, inside);
}

/** Finish with one colour that the shared lists of materials do not have. */
export type Coloured = ArtFinish & { colour: Rgb };
export const ownFinish = (id: string, en: string, th: string, hex: string): Coloured =>
  ({ id, name: { en, th }, swatch: rgb(hex), colour: rgb(hex) });
