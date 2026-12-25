import { hexRgb as rgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid, ArtPaint } from "../../voxelArt/artGrid.js";

// Trunk, arms and legs in cubes of 1/32 m. Heights count from the floor of the standing person, x and z from the middle.

/** Joints of the standing person: the point around which each part turns. */
export const JOINTS = {
  neck: [0, 21, 0], shoulder: [8.5, 20, 0], elbow: [8.5, 14.5, 0], palm: [8.5, 11, 0], hip: [3, 8.5, -0.5], knee: [3, 4.5, -0.5],
  /** Where the lower half of a cape hangs. */
  cloak: [0, 12, -5],
} as const;
/** The trunk's grid: x and z of its middle. Heights are the same as the person's. */
export const TRUNK = { x: 18, z: 16, nx: 36, ny: 34, nz: 32 } as const;
/** The chest within it: first and last layer, seen from the middle, and its heights. */
export const CHEST = { left: -7, wide: 14, back: -4, front: 3, deep: 8, low: 8, high: 22 } as const;

export const PAPER = rgb("#fbf7ee"), DARK = rgb("#3a3346"), GOLD = rgb("#f2c14e");
const SHADE = 0.84;

/** Cloth with a few lighter stitches, two cubes wide. */
export const cloth = (c: Rgb): ArtPaint => (x, y, z) => (((x >> 1) * 7 + (y >> 1) * 13 + (z >> 1) * 5) % 11 === 0 ? tone(c, 1.06) : c);

export type Tailor = ReturnType<typeof tailor>;
/** Tools to paint clothes on a trunk. x and z count from its middle; `top` and `trim` are the two colours of the garment. */
export function tailor(g: ArtGrid, top: Rgb, trim: Rgb, accent: Rgb = PAPER) {
  const { x: cx, z: cz } = TRUNK, { left, wide, back, front, deep, low } = CHEST;
  /** Only where cloth is already: buttons, stripes, pockets. */
  const on = (x: number, y: number, z: number, w: number, h: number, d: number, paint: ArtPaint) =>
    g.box(cx + x, y, cz + z, w, h, d, (px, py, pz, u, v, t) => (!g.at(px, py, pz) ? null : typeof paint === "function" ? paint(px, py, pz, u, v, t) : paint));
  return {
    g, top, trim, accent, dark: tone(top, SHADE), on,
    body: (paint: ArtPaint) => g.softBox(cx + left, low, cz + back, wide, CHEST.high - low, deep, 2, paint),
    /** All around the trunk. */
    band: (y: number, h: number, paint: ArtPaint) => on(left, y, back, wide, h, deep, paint),
    /** On the front of the chest, and on the back. */
    chest: (x: number, y: number, w: number, h: number, paint: ArtPaint) => on(x, y, front, w, h, 1, paint),
    spine: (x: number, y: number, w: number, h: number, paint: ArtPaint) => on(x, y, back, w, h, 1, paint),
    /** Stands `ahead` cubes out of the chest: collars, aprons, ties. */
    proud: (x: number, y: number, w: number, h: number, paint: ArtPaint, ahead = 1, thick = 1) => g.box(cx + x, y, cz + front + ahead, w, h, thick, paint),
    /** The same behind the back. */
    behind: (x: number, y: number, w: number, h: number, paint: ArtPaint, away = 1, thick = 1) => g.box(cx + x, y, cz + back - away - thick + 1, w, h, thick, paint),
    /** A skirt of cloth from the waist down to `lowest`; `open` cubes on each side of the middle stay free in front. */
    flare(lowest: number, spread: number, paint: ArtPaint, open = 0) {
      for (let y = lowest; y < low + 2; y += 1) {
        const out = Math.round((low + 2 - y) * spread), deeper = out >> 1;
        g.softBox(cx + left - out, y, cz + back - deeper, wide + out * 2, 1, deep + deeper * 2, 2, (x, py, z, u, v, t) =>
          (open && z >= cz + front - 1 && Math.abs(x - cx + 0.5) < open ? null : typeof paint === "function" ? paint(x, py, z, u, v, t) : paint));
      }
    },
  };
}
