import { hexRgb as rgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import type { HeadPlace } from "../head/place.js";

export const CAST_FACES = ["walrus", "monocle", "goatee"] as const;
export type CastFace = (typeof CAST_FACES)[number];

const GOLD = rgb("#f2c14e"), GLASS = rgb("#c9f1f5");
/** Pieces of a big moustache: column, row, width. Its ends hang lower. */
const WALRUS = [[-6, 3, 5], [1, 3, 5], [-3, 4, 6], [-7, 2, 3], [4, 2, 3]] as const;

/** Beards leave the mouth free. */
export const PAINT_CAST_FACE: Record<CastFace, (g: ArtGrid, at: HeadPlace, hair: Rgb) => void> = {
  walrus: (g, at, hair) => {
    const { bottom: b, front: f, middle: m, left, width } = at;
    if (at.side) g.softBox(left - 1, b + 2, f - 3, width + 2, 3, 4, 1, hair);
    else for (const [x, y, w] of WALRUS) g.box(m + x, b + y, f + 1, w, 1, 1, y === 2 ? tone(hair, 0.88) : hair);
  },
  monocle: (g, at) => {
    const { bottom: b, front: f, middle: m } = at, wide = 5, high = 10;
    const ring = (u: number, v: number) => ((u === 0 || u === wide - 1) && v > 0 && v < high - 1 ? GOLD : (v === 0 || v === high - 1) && u > 0 && u < wide - 1 ? GOLD : u + v === high - 1 ? GLASS : null);
    if (at.side) g.box(at.right, b + 4, f - 6, 1, high, wide, (_x, _y, _z, _u, v, t) => ring(t, v)).box(at.right, b, f - 7, 1, 5, 1, GOLD);
    else g.box(m + 3, b + 4, f + 1, wide, high, 1, (_x, _y, _z, u, v) => ring(u, v)).box(m + 8, b - 1, f + 1, 1, 6, 1, GOLD);
  },
  goatee: (g, at, hair) => {
    const { bottom: b, front: f, middle: m } = at;
    g.softBox(m - 3, b - 3, f - 1, 6, 4, 3, 1, (x, y) => ((x * 3 + y) % 5 === 0 ? tone(hair, 0.88) : hair));
    if (!at.side) g.box(m - 4, b + 4, f + 1, 3, 1, 1, hair).box(m + 1, b + 4, f + 1, 3, 1, 1, hair);
  },
};
