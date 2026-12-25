import { mixRgb, type Rgb } from "../../voxelArt/artColour.js";
import type { ArtPaint } from "../../voxelArt/artGrid.js";
import { noise } from "../materials.js";

// A flat canvas for everything that is painted on a wall thing: pictures, posters, screens, window views, signs.

/** A colour, or a function of the place on the canvas; its null leaves the pixel as it is. */
export type Ink = Rgb | ((x: number, y: number) => Rgb | null);
export type Point = readonly [x: number, y: number];
type Area = readonly [left: number, bottom: number, right: number, top: number];
export type Palette = Readonly<Record<string, Rgb>>;

/**
 * The 2D view looks at a wall from above, so it shows only three of every four rows of an upright surface. Tiny drawings
 * and letters are therefore laid out in screen rows: each of their rows is sure to be seen, and in 3D every third one is
 * two cubes high.
 */
export const screenRow = (y: number) => Math.floor((y * 3 + 1) / 4);
/** Cubes of height that a drawing of `rows` screen rows needs. */
export const rowsToCubes = (rows: number) => Math.ceil((rows * 4) / 3);

const NOTHING = -1;

export class Painting {
  private readonly pixels: Int32Array;

  /** `bottom` is the height in the model at which the canvas starts; small drawings need it to find the screen rows. */
  constructor(
    readonly w: number,
    readonly h: number,
    readonly bottom = 0,
  ) {
    this.pixels = new Int32Array(w * h).fill(NOTHING);
  }

  /** The colour at a place, null where nothing was painted. */
  at(x: number, y: number): Rgb | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    const colour = this.pixels[y * this.w + x]!;
    return colour === NOTHING ? null : colour;
  }

  dot(x: number, y: number, ink: Ink): this {
    const xi = Math.round(x),
      yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= this.w || yi >= this.h) return this;
    const colour = typeof ink === "function" ? ink(xi, yi) : ink;
    if (colour !== null) this.pixels[yi * this.w + xi] = colour;
    return this;
  }

  /** Paints every pixel for which `inside` holds; `area` (left, bottom, right, top) saves looking at the whole canvas. */
  where(inside: (x: number, y: number) => boolean, ink: Ink, area: Area = [0, 0, this.w, this.h]): this {
    const right = Math.min(this.w - 1, Math.ceil(area[2])),
      top = Math.min(this.h - 1, Math.ceil(area[3]));
    for (let y = Math.max(0, Math.floor(area[1])); y <= top; y += 1)
      for (let x = Math.max(0, Math.floor(area[0])); x <= right; x += 1) if (inside(x, y)) this.dot(x, y, ink);
    return this;
  }

  fill(ink: Ink): this {
    return this.rect(0, 0, this.w, this.h, ink);
  }

  rect(x: number, y: number, w: number, h: number, ink: Ink): this {
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) this.dot(x + i, y + j, ink);
    return this;
  }

  /** Flat bands of sky from the top down, each `[colour, height]`, with a broken row where two bands meet. */
  bands(top: number, layers: readonly (readonly [Rgb, number])[]): this {
    let y = top;
    layers.forEach(([colour, height], i) => {
      this.rect(0, y - height, this.w, height, colour);
      const above = layers[i - 1]?.[0];
      if (above !== undefined) this.rect(0, y - 1, this.w, 1, (x) => (x % 4 < 2 ? mixRgb(above, colour, 0.5) : null));
      y -= height;
    });
    return this;
  }

  disc(cx: number, cy: number, r: number, ink: Ink, ry = r): this {
    return this.where((x, y) => ((x + 0.5 - cx) / r) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1, ink, [
      cx - r,
      cy - ry,
      cx + r,
      cy + ry,
    ]);
  }

  ring(cx: number, cy: number, r: number, thick: number, ink: Ink): this {
    return this.where(
      (x, y) => {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        return d <= r && d > r - thick;
      },
      ink,
      [cx - r, cy - r, cx + r, cy + r],
    );
  }

  line(x0: number, y0: number, x1: number, y1: number, ink: Ink, thick = 1): this {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let i = 0; i <= steps; i += 1) {
      const q = i / steps;
      this.rect(Math.round(x0 + (x1 - x0) * q), Math.round(y0 + (y1 - y0) * q), thick, thick, ink);
    }
    return this;
  }

  /** Several lines, each from the point before. */
  path(points: readonly Point[], ink: Ink, thick = 1): this {
    for (let i = 1; i < points.length; i += 1) this.line(...points[i - 1]!, ...points[i]!, ink, thick);
    return this;
  }

  /** Land: everything below the line `heightAt`. */
  ridge(heightAt: (x: number) => number, ink: Ink): this {
    return this.where((x, y) => y < heightAt(x), ink);
  }

  polygon(points: readonly Point[], ink: Ink): this {
    const xs = points.map(([x]) => x),
      ys = points.map(([, y]) => y);
    return this.where((x, y) => isInside(points, x + 0.5, y + 0.5), ink, [
      Math.min(...xs) - 1,
      Math.min(...ys) - 1,
      Math.max(...xs),
      Math.max(...ys),
    ]);
  }

  /** A hand-drawn picture, one letter per pixel (see `screenRow`). Letters missing from the palette stay clear. */
  stamp(x: number, y: number, rows: readonly string[], palette: Palette): this {
    const first = screenRow(this.bottom + y);
    // Of two cubes that share a screen row the 2D view shows the lower one, so a drawing never starts on the upper one.
    const start = y > 0 && screenRow(this.bottom + y - 1) === first ? y - 1 : y;
    for (let cube = start; cube < this.h; cube += 1) {
      const row = rows[rows.length - 1 - (screenRow(this.bottom + cube) - first)];
      if (row === undefined) break;
      for (let i = 0; i < row.length; i += 1) {
        const colour = palette[row[i]!];
        if (colour !== undefined) this.dot(x + i, cube, colour);
      }
    }
    return this;
  }

  /** Letters 5 rows high and 3 to 5 pixels wide, times `scale`, with one pixel between them. */
  text(x: number, y: number, words: string, ink: Rgb, scale = 1): this {
    let left = x;
    for (const letter of words) {
      const drawn = LETTERS[letter] ?? LETTERS[" "]!;
      const rows = drawn.flatMap((row) => Array<string>(scale).fill([...row].map((c) => c.repeat(scale)).join("")));
      this.stamp(left, y, rows, { "#": ink });
      left += (drawn[0]!.length + 1) * scale;
    }
    return this;
  }

  /** The same letters, in the middle between two places. */
  centredText(from: number, to: number, y: number, words: string, ink: Rgb, scale = 1): this {
    return this.text(Math.round((from + to - textWidth(words) * scale) / 2), y, words, ink, scale);
  }

  /** For `grid.box(…)` of the same width and height. */
  paint(): ArtPaint {
    return (_x, _y, _z, u, v) => this.at(u, v);
  }
}

function isInside(points: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i]!,
      [xj, yj] = points[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const LETTERS: Readonly<Record<string, readonly string[]>> = {
  " ": ["   ", "   ", "   ", "   ", "   "],
  A: [" # ", "# #", "###", "# #", "# #"],
  B: ["## ", "# #", "## ", "# #", "## "],
  C: ["###", "#  ", "#  ", "#  ", "###"],
  D: ["## ", "# #", "# #", "# #", "## "],
  E: ["###", "#  ", "## ", "#  ", "###"],
  F: ["###", "#  ", "## ", "#  ", "#  "],
  G: ["###", "#  ", "# #", "# #", "###"],
  H: ["# #", "# #", "###", "# #", "# #"],
  I: ["###", " # ", " # ", " # ", "###"],
  J: ["  #", "  #", "  #", "# #", "###"],
  K: ["#  #", "# # ", "##  ", "# # ", "#  #"],
  L: ["#  ", "#  ", "#  ", "#  ", "###"],
  M: ["#   #", "## ##", "# # #", "#   #", "#   #"],
  N: ["#  #", "## #", "# ##", "#  #", "#  #"],
  O: ["###", "# #", "# #", "# #", "###"],
  P: ["###", "# #", "###", "#  ", "#  "],
  Q: ["###", "# #", "# #", "###", "  #"],
  R: ["### ", "#  #", "### ", "# # ", "#  #"],
  S: ["###", "#  ", "###", "  #", "###"],
  T: ["###", " # ", " # ", " # ", " # "],
  U: ["# #", "# #", "# #", "# #", "###"],
  V: ["# #", "# #", "# #", "# #", " # "],
  W: ["#   #", "#   #", "# # #", "## ##", "#   #"],
  X: ["# #", "# #", " # ", "# #", "# #"],
  Y: ["# #", "# #", " # ", " # ", " # "],
  Z: ["###", "  #", " # ", "#  ", "###"],
  0: ["###", "# #", "# #", "# #", "###"],
  1: [" # ", "## ", " # ", " # ", "###"],
  2: ["###", "  #", "###", "#  ", "###"],
  3: ["###", "  #", "###", "  #", "###"],
  4: ["# #", "# #", "###", "  #", "  #"],
  5: ["###", "#  ", "###", "  #", "###"],
  6: ["###", "#  ", "###", "# #", "###"],
  7: ["###", "  #", "  #", "  #", "  #"],
  8: ["###", "# #", "###", "# #", "###"],
  9: ["###", "# #", "###", "  #", "###"],
  "!": [" # ", " # ", " # ", "   ", " # "],
  ":": ["   ", " # ", "   ", " # ", "   "],
  "+": ["   ", " # ", "###", " # ", "   "],
  "=": ["   ", "###", "   ", "###", "   "],
  "?": ["###", "  #", " ##", "   ", " # "],
};

/** Pixels that a word needs at scale 1. */
const textWidth = (words: string) =>
  [...words].reduce((sum, letter) => sum + (LETTERS[letter] ?? LETTERS[" "]!)[0]!.length + 1, -1);

/** Loose dots, such as stars or petals: `share` 0..1 of all pixels, never two side by side. */
export const scattered =
  (share: number, seed: number, colours: readonly Rgb[]): Ink =>
  (x, y) =>
    (x + y) % 2 === 0 && noise(x, y, seed) < share * 2 ? colours[Math.floor(noise(x, y, seed + 1) * colours.length)]! : null;
