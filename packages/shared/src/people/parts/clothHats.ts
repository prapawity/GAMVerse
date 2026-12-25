import { hexRgb as rgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { band, besideHead, bothSides, brim, crown, fluff, peak, seams, towardViewer, type HeadPainter, type HeadPlace } from "./headPlace.js";
import { opening } from "./hood.js";
import { earFlaps } from "./workHats.js";

/** Hats and scarves of cloth, felt, fur and paper. */
export const CLOTH_HATS = ["sunhat", "alpine", "kerchief", "ushanka", "knit-flaps", "top-hat", "ear-muffs", "ranger", "newsboy", "fur-hood", "flat-cap", "backwards-cap", "paper-hat", "cook-scarf", "shepherd-hat", "cocked-hat"] as const;
export type ClothHat = (typeof CLOTH_HATS)[number];

const CREAM = rgb("#fbf0d8"), WHITE = rgb("#fffaf0"), GOLD = rgb("#f2c14e"), RED = rgb("#d9443a"), WINE = rgb("#a92f3a");
/** Dots two cubes wide, also on top, where only x and z change. */
const dotted = (x: number, y: number, z: number) => { const row = (y * 3 + z * 4) >> 2; return row % 5 < 2 && (x + (Math.floor(row / 5) % 2) * 3) % 6 < 2; };
const EDELWEISS = ["...##...", ".#.##.#.", "..####..", "###oo###", "###oo###", "..####..", ".#.##.#.", "...##..."];
/** Spots on a painter's paper hat: place, height, colour. */
const SPLASHES = [[-8, 19, RED], [-3, 24, rgb("#1f86c9")], [4, 20, rgb("#f2b632")], [7, 22, rgb("#2f8a4c")], [0, 28, rgb("#7a4fb0")]] as const;

/** A flower on the front of a hat, or on both its sides. */
function flower(g: ArtGrid, at: HeadPlace, rows: readonly string[], low: number, out: number, colour: Rgb): void {
  rows.forEach((row, v) => [...row].forEach((sign, u) => {
    if (sign === ".") return;
    const y = at.bottom + low + rows.length - 1 - v, i = u - (row.length >> 1), paint = sign === "o" ? GOLD : colour;
    if (at.side) for (const x of [at.left - out, at.right + out - 2]) g.box(x, y, Math.round(at.centre) + 3 + i, 2, 1, 1, paint);
    else g.box(at.middle + i, y, at.front + out - 1, 1, 1, 2, paint);
  }));
}
type Sheet = { low: number; half: number; /** Height at a distance from the middle. */ tall: (u: number) => number; colour: Rgb; edge: Rgb };
/** Paper folded across the whole head. */
function folded(g: ArtGrid, at: HeadPlace, deep: number, { low, half, tall, colour, edge }: Sheet): void {
  const { box } = towardViewer(g, at), thick = (at.side ? at.width : at.depth) + deep;
  for (let u = -half; u < half; u += 1) { const h = Math.round(tall(u + 0.5)); box(u, low, 1, h, thick, colour); box(u, low + h - 1, 1, 1, thick, edge); }
}
/** A brim turned up all around like a boat, highest at the two ends that the viewer sees left and right. */
const WALL = 2, WALL_LOW = 3.4, WALL_RISE = 7.5, BOAT_ROUND = 2.8, BOAT_LONG = 6.5, BOAT_DEEP = 3.5;
function cocked(g: ArtGrid, at: HeadPlace, low: number, colour: Rgb, edge: Rgb): void {
  const half = (at.side ? at.depth : at.width) / 2 + BOAT_LONG, deep = (at.side ? at.width : at.depth) / 2 + BOAT_DEEP;
  const inside = (u: number, t: number, less: number) => (Math.abs(u) / (half - less)) ** BOAT_ROUND + (Math.abs(t) / (deep - less)) ** BOAT_ROUND <= 1;
  for (let u = Math.floor(-half) + 0.5; u < half; u += 1) {
    const high = Math.round(WALL_LOW + WALL_RISE * (Math.abs(u) / half) ** 2);
    for (let t = Math.floor(-deep) + 0.5; t < deep; t += 1) {
      if (!inside(u, t, 0)) continue;
      const x = at.middle + (at.side ? t : u) - 0.5, z = at.centre + (at.side ? u : t) - 0.5, y0 = at.bottom + low;
      if (inside(u, t, WALL)) g.box(x, y0, z, 1, 1, 1, tone(colour, 0.7)); else g.box(x, y0, z, 1, high, 1, (_x, y) => (y >= y0 + high - 2 ? edge : colour));
    }
  }
  const z = Math.round(at.centre + deep) - 1;
  if (!at.side) g.box(at.middle - 2, at.bottom + low + 1, z, 4, 3, 2, CREAM).box(at.middle - 1, at.bottom + low + 2, z + 2, 2, 1, 1, RED);
}

export const PAINT_CLOTH_HAT: HeadPainter<ClothHat> = {
  sunhat: (g, at, c, trim) => {
    const z = Math.round(at.centre) - 1, x = at.right - 2, y = at.bottom + 20;
    brim(g, at, 19, 8, (px, _y, pz) => ((px + pz) % 4 === 0 ? tone(c, 0.9) : c)); crown(g, at, 20, 29, c, 1); band(g, at, 20, 23, trim);
    g.softBox(x, y, z, 6, 6, 5, 2, trim).box(x + 2, y + 2, z + 4, 2, 2, 2, tone(trim, 1.3));
  },
  alpine: (g, at, c, trim) => {
    const z = Math.round(at.centre) - 1, b = at.bottom;
    brim(g, at, 18, 3, tone(c, 0.85)); crown(g, at, 19, 30, seams(c), 0); band(g, at, 20, 22, trim, 1); g.box(at.left + 3, b + 29, z, at.width - 6, 2, 3, null);
    for (let i = 0; i < 11; i += 1) g.box(at.right + (i >> 2), b + 21 + i, z - (i >> 2), 2, 1, 3, i > 7 ? CREAM : i % 3 ? RED : WINE);
  },
  kerchief: (g, at, c, trim) => {
    const open = opening(at), dark = tone(c, 0.8), b = at.bottom, m = at.middle, f = at.front, fold = (x: number) => Math.abs(x - m + 0.5);
    crown(g, at, -1, 26, (x, y, z) => {
      if (z > open && y < b + 17) return null;
      // From behind: the seam in the middle, a dark line at the neck and a hem.
      if ((z > open - 2 && y < b + 19) || y < b || (z < at.back + 2 && y < b + 12 && fold(x) < 1)) return dark;
      return y < b + 2 && z < open ? trim : dotted(x, y, z) ? trim : c;
    }, 1.8, true);
    g.softBox(m - 2, b - 2, f - 1, 4, 3, 3, 1, dark).box(m - 5, b - 4, f, 3, 3, 1, c).box(m + 2, b - 4, f, 3, 3, 1, c);
  },
  ushanka: (g, at, c, trim) => { crown(g, at, 16, 29, seams(c), 1); crown(g, at, 17, 23, fluff(trim), 3); earFlaps(g, at, 1, fluff(trim)); },
  "knit-flaps": (g, at, c, trim) => {
    const z = Math.round(at.centre), b = at.bottom;
    crown(g, at, 16, 28, (x, y, pz) => (y - b === 19 || y - b === 23 ? trim : y - b === 21 && (x + pz) % 3 === 0 ? CREAM : c)); earFlaps(g, at, 5, c);
    g.ball(at.middle, b + 30, at.centre, 3.4, 3, 3.4, fluff(trim));
    bothSides((s) => { const x = besideHead(at, s, 1); g.box(x, b - 3, z - 1, 1, 8, 1, trim).ball(x + 0.5, b - 4, z, 1.6, 1.6, 1.6, trim); });
  },
  "top-hat": (g, at, c, trim) => {
    const { width, depth, bottom: b } = at, round = (u: number, _v: number, t: number) => ((u + 0.5) / (width / 2) - 1) ** 2 + ((t + at.back - 0.5 - at.centre) / (depth / 2 + 1)) ** 2 < 1.1;
    brim(g, at, 19, 4, tone(c, 0.86)); g.shape(at.left, b + 20, at.back - 1, width, 14, depth + 2, round, (x, y) => (y < b + 24 ? trim : x < at.middle - 5 ? tone(c, 1.16) : c));
  },
  "ear-muffs": (g, at, c, trim) => {
    const z = Math.round(at.centre) - 1, b = at.bottom;
    g.box(at.left - 2, b + 11, z, 2, 16, 3, trim).box(at.right, b + 11, z, 2, 16, 3, trim).box(at.left - 1, b + 26, z, at.width + 2, 2, 3, trim);
    bothSides((s) => { g.ball(s < 0 ? at.left - 1.5 : at.right + 1.5, b + 9, at.centre, 3, 4.6, 4.6, fluff(c)); });
  },
  ranger: (g, at, c, trim) => {
    brim(g, at, 19, 6, tone(c, 0.92)); crown(g, at, 20, 30, seams(c), 0); band(g, at, 20, 22, trim, 1);
    bothSides((s) => { g.box(at.middle + s * 5 - 1, at.bottom + 27, Math.round(at.centre) + 2, 2, 3, 6, tone(c, 0.84)); });
  },
  newsboy: (g, at, c, trim) => {
    band(g, at, 17, 21, tone(c, 0.86), 1); crown(g, at, 20, 27, (x, y, z) => ((x + z) % 6 === 0 || y % 5 === 0 ? tone(c, 0.88) : c), 4); peak(g, at, 17, 4, tone(c, 0.78));
    g.ball(at.middle, at.bottom + 27.5, at.centre, 1.6, 1.4, 1.6, trim);
  },
  "fur-hood": (g, at, c, trim) => {
    const { side, bottom: b } = at, open = opening(at), fur = fluff(trim), across = (x: number) => (side ? 0 : Math.abs(x - at.middle + 0.5));
    crown(g, at, -1, 27, (x, y, z) => (z > open && y < b + 16 && across(x) < 10 ? null : y < b + 1 ? tone(c, 0.6) : seams(c)(x, y, z)), 2.4, true);
    crown(g, at, -1, 23, (x, y, z) => {
      const face = z > open && y < b + 16 && (side || (y > b - 1 && across(x) < 9.6));
      return z < open - 1 || face || (y < b + 1 && z > at.front + 1) ? null : fur(x, y, z);
    }, 3.6);
  },
  /** Low and flat, with patches of dust. */
  "flat-cap": (g, at, c, trim) => {
    const dusty = (x: number, z: number) => ((x >> 1) * 5 + (z >> 1) * 3) % 31 < 2;
    band(g, at, 17, 20, tone(c, 0.7), 1.4); peak(g, at, 17, 4, tone(c, 0.5));
    crown(g, at, 19, 24, (x, _y, z) => (dusty(x, z) ? trim : ((at.side ? z : x) + 40) % 6 === 0 ? tone(c, 0.82) : c), 2.4);
  },
  /** The peak shades the neck; a strap crosses the forehead. */
  "backwards-cap": (g, at, c, trim) => {
    const b = at.bottom, m = at.middle, dark = tone(c, 0.76), wide = Math.min(18, at.width - 1);
    crown(g, at, 16, 27, (x, _y, z) => (Math.abs(Math.abs((at.side ? z - at.centre : x - m) + 0.5) - 5) < 0.6 ? dark : c));
    band(g, at, 16, 18, dark, 2.2); g.roundTop(m - wide / 2, b + 15, at.back - 7, wide, 2, 8, 4, dark);
    if (!at.side) g.box(m - 4, b + 18, at.front + 1, 8, 4, 2, (_x, _y, _z, u, v) => (v === 3 && (u === 0 || u === 7) ? null : tone(c, 0.5))).box(m - 5, b + 17, at.front + 2, 10, 2, 1, trim);
  },
  /** Folded from an old newspaper by somebody who paints walls. */
  "paper-hat": (g, at, c, trim) => {
    const half = (at.side ? at.depth : at.width) / 2 + 3;
    folded(g, at, 2, { low: 18, half, tall: (u) => (half - Math.abs(u)) * 1.15 + 1, colour: c, edge: tone(c, 0.86) });
    folded(g, at, 4, { low: 17, half, tall: () => 5, colour: tone(c, 0.95), edge: trim });
    const { box } = towardViewer(g, at), thick = (at.side ? at.width : at.depth) + 6;
    for (const [u, y, colour] of SPLASHES) box(u, y, 2, 2, thick, colour);
  },
  /** A white cotton cloth with rings, knotted above the forehead: two ends stand up. */
  "cook-scarf": (g, at, c, trim) => {
    const { box } = towardViewer(g, at), ring = (x: number, y: number, z: number) => {
      const u = (((at.side ? z : x) + 44) % 8) - 3.5, v = (((y * 3 + (at.side ? x : z) * 4) >> 2) % 8) - 3.5, r = Math.hypot(u, v); return r < 2.9 && r > 1.4;
    };
    crown(g, at, 16, 26, (x, y, z) => (ring(x, y, z) ? trim : c)); band(g, at, 16, 19, trim, 2.4);
    const knot = at.side ? 8 : 5;
    for (const s of [-1, 1]) for (let k = 0; k < 9; k += 1) box(knot + s * (1 + (k >> 1)) - 1, 23 + k, k < 7 ? 3 : 2, 1, 4, k > 6 ? c : trim);
    box(knot - 1, 22, 3, 4, 5, tone(trim, 1.3));
  },
  /** Broad and low, with a white star of the mountains. */
  "shepherd-hat": (g, at, c, trim) => {
    brim(g, at, 18, 7, (x, _y, z) => ((x + z) % 7 === 0 ? tone(c, 0.9) : c)); crown(g, at, 19, 26, seams(tone(c, 1.12)), 0.6); band(g, at, 19, 21, trim, 1.2);
    flower(g, at, EDELWEISS, 19, 3, WHITE);
  },
  "cocked-hat": (g, at, c, trim) => { cocked(g, at, 18, tone(c, 1.1), trim); crown(g, at, 18, 27, tone(c, 0.86), 1.4); },
};
