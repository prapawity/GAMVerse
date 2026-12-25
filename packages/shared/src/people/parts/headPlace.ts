import { toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import type { ArtEffect, ArtGrid, ArtPaint } from "../../voxelArt/artGrid.js";
import { ART_LIFT } from "../../voxelArt/spriteBake.js";
import { paintCap, type HeadPlace } from "../head/place.js";

export type { HeadPlace };
export type HeadPainter<Kind extends string> = Record<Kind, (grid: ArtGrid, at: HeadPlace, colour: Rgb, trim: Rgb) => void>;
export type CubePaint = (x: number, y: number, z: number) => Rgb | null;

/** Top of the eyes above the chin. Hats stay above it, also when seen from above. */
const EYES_TOP = 13;
/** A brim this high above the chin may reach so far ahead of the face before it covers the eyes. */
const brimAhead = (height: number, wanted: number) => Math.max(2, Math.min(wanted, Math.floor((height - EYES_TOP) * ART_LIFT)));

/** The crown of a hat: a dome over the head from `low` to `high` above the chin. */
export function crown(grid: ArtGrid, at: HeadPlace, low: number, high: number, paint: CubePaint | Rgb, out = 2, tucked = false): ArtGrid {
  paintCap(grid, at, low, high, out, (h, x, z) => (typeof paint === "number" ? paint : paint(Math.round(x + at.middle - 0.5), at.bottom + h, Math.round(z + at.centre - 0.5))), tucked);
  return grid;
}
/** A ribbon or band around the head, as wide at the top as below. */
export function band(grid: ArtGrid, at: HeadPlace, low: number, high: number, paint: CubePaint | Rgb, out = 2): ArtGrid {
  const { width, depth } = at, rx = width / 2 + out, rz = depth / 2 + out, x0 = Math.floor(at.middle - rx), z0 = Math.floor(at.centre - rz);
  return grid.shape(x0, at.bottom + low, z0, Math.ceil(rx * 2) + 1, high - low, Math.ceil(rz * 2) + 1, (u, _v, t) => Math.abs((x0 + u + 0.5 - at.middle) / rx) ** 3 + Math.abs((z0 + t + 0.5 - at.centre) / rz) ** 3 <= 1, paint);
}
/** A flat brim all around, as wide as asked at the sides and behind, never over the eyes. */
export function brim(grid: ArtGrid, at: HeadPlace, height: number, out: number, paint: ArtPaint, thick = 2): ArtGrid {
  const ahead = brimAhead(height, out);
  return grid.roundTop(at.left - out, at.bottom + height, at.back - out, at.width + out * 2, thick, at.depth + out + ahead, Math.min(out + 4, 9), paint);
}
/** Only the peak of a cap. */
export function peak(grid: ArtGrid, at: HeadPlace, height: number, out: number, paint: ArtPaint): ArtGrid {
  const wide = Math.min(18, at.width - 2);
  return grid.roundTop(at.middle - wide / 2, at.bottom + height, at.front + 1, wide, 2, brimAhead(height, out) + 1, 2, paint);
}
/** Runs `paint` for the left (-1) and the right (1) side of the head. */
export const bothSides = (paint: (side: -1 | 1) => void) => { paint(-1); paint(1); };
/** First column of a thing `thick` cubes wide that lies against the side of the head. */
export const besideHead = (at: HeadPlace, side: -1 | 1, thick: number, off = 0) => (side < 0 ? at.left - thick - off : at.right + off);

/**
 * Ears, rays and antlers are flat pictures that face the viewer: they stand across the head from the front, and along it
 * in pictures from the side, where they would be thin sticks. `u` counts from the middle of the head to its right, or ahead.
 */
export function towardViewer(grid: ArtGrid, at: HeadPlace) {
  const middle = Math.round(at.centre);
  const box = (u: number, y: number, w: number, h: number, thick: number, paint: ArtPaint, effect: ArtEffect = 0) => {
    const near = -(thick >> 1);
    if (at.side) grid.box(at.middle + near, at.bottom + y, middle + u, thick, h, w, paint, effect); else grid.box(at.middle + u, at.bottom + y, middle + near, w, h, thick, paint, effect);
  };
  return {
    box,
    /** The face of a box that is already there, on both sides that can be seen. */
    inlay: (u: number, y: number, w: number, h: number, thick: number, colour: Rgb) => box(u, y, w, h, thick + 2, colour),
    ball(u: number, y: number, r: number, paint: ArtPaint, effect: ArtEffect = 0, high = r) {
      if (at.side) grid.ball(at.middle, at.bottom + y, middle + u, r, high, r, paint, effect); else grid.ball(at.middle + u, at.bottom + y, middle, r, high, r, paint, effect);
    },
    bar(u0: number, y0: number, u1: number, y1: number, thick: number, paint: ArtPaint, effect: ArtEffect = 0) {
      const steps = Math.ceil(Math.hypot(u1 - u0, y1 - y0) * 2);
      for (let i = 0; i <= steps; i += 1) box(Math.round(u0 + ((u1 - u0) * i) / steps - thick / 2), Math.round(y0 + ((y1 - y0) * i) / steps), thick, thick, thick, paint, effect);
    },
  };
}
/** Where a pair of ears stands: left and right from the front; from the side one ear, a little behind the middle. */
export const earPlaces = (at: HeadPlace, apart: number): readonly number[] => (at.side ? [-2] : [-apart, apart]);

export const seams = (c: Rgb): CubePaint => (x, _y, z) => ((x + z) % 9 === 0 ? tone(c, 0.9) : c);
export const fluff = (c: Rgb): CubePaint => (x, y, z) => ((x * 5 + y * 3 + z * 7) % 6 === 0 ? tone(c, 0.9) : c);
