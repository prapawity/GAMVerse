import { toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid, ArtPaint } from "../../voxelArt/artGrid.js";
import { ART_LIFT } from "../../voxelArt/spriteBake.js";
import { paintCap, type HeadPlace } from "../head/place.js";

export type { HeadPlace };
export const headSize = ({ width, depth, side, back, front }: HeadPlace) => ({ width, depth, side, mid: (back + front) / 2 });

/** Top of the eyes above the chin. Hats stay above it, also when seen from above. */
const EYES_TOP = 13;
/** A brim this high above the chin may reach so far ahead of the face before it covers the eyes. */
const brimAhead = (height: number, wanted: number) => Math.max(2, Math.min(wanted, Math.floor((height - EYES_TOP) * ART_LIFT)));

/** The crown of a hat: a dome over the head from `low` to `high` above the chin. */
export function crown(grid: ArtGrid, at: HeadPlace, low: number, high: number, paint: CubePaint | Rgb, out = 2): ArtGrid {
  paintCap(grid, at, low, high, out, (h, x, z) => (typeof paint === "number" ? paint : paint(Math.round(x + at.middle - 0.5), at.bottom + h, Math.round(z + at.centre - 0.5))));
  return grid;
}
/** A ribbon or band around the head, as wide at the top as below. */
export function band(grid: ArtGrid, at: HeadPlace, low: number, high: number, paint: CubePaint | Rgb, out = 2): ArtGrid {
  const { width, depth } = at, rx = width / 2 + out, rz = depth / 2 + out, x0 = Math.floor(at.middle - rx), z0 = Math.floor(at.centre - rz);
  return grid.shape(x0, at.bottom + low, z0, Math.ceil(rx * 2) + 1, high - low, Math.ceil(rz * 2) + 1, (u, _v, t) => Math.abs((x0 + u + 0.5 - at.middle) / rx) ** 3 + Math.abs((z0 + t + 0.5 - at.centre) / rz) ** 3 <= 1, paint);
}
/** A flat brim all around, as wide as asked at the sides and behind, never over the eyes. */
export function brim(grid: ArtGrid, at: HeadPlace, height: number, out: number, paint: ArtPaint, thick = 2): ArtGrid {
  const { width, depth } = headSize(at), ahead = brimAhead(height, out);
  return grid.roundTop(at.left - out, at.bottom + height, at.back - out, width + out * 2, thick, depth + out + ahead, Math.min(out + 4, 9), paint);
}
/** Only the peak of a cap. */
export function peak(grid: ArtGrid, at: HeadPlace, height: number, out: number, paint: ArtPaint): ArtGrid {
  const { width } = headSize(at), wide = Math.min(18, width - 2);
  return grid.roundTop(at.middle - wide / 2, at.bottom + height, at.front + 1, wide, 2, brimAhead(height, out) + 1, 2, paint);
}
/** Runs `paint` for the left (-1) and the right (1) side of the head. */
export const bothSides = (paint: (side: -1 | 1) => void) => { paint(-1); paint(1); };
/** First column of a thing `thick` cubes wide that lies against the side of the head. */
export const besideHead = (at: HeadPlace, side: -1 | 1, thick: number, off = 0) => (side < 0 ? at.left - thick - off : at.right + off);

export type HeadPainter<Kind extends string> = Record<Kind, (grid: ArtGrid, at: HeadPlace, colour: Rgb, trim: Rgb) => void>;

export type CubePaint = (x: number, y: number, z: number) => Rgb | null;
export const seams = (c: Rgb) => (x: number, _y: number, z: number): Rgb => ((x + z) % 9 === 0 ? tone(c, 0.9) : c);
export const fluff = (c: Rgb) => (x: number, y: number, z: number): Rgb => ((x * 5 + y * 3 + z * 7) % 6 === 0 ? tone(c, 0.9) : c);
