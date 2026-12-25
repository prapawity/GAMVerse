import { hexRgb as rgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { headSize, type HeadPlace } from "./headPlace.js";

export const CAST_FACES = ["walrus", "monocle", "goatee"] as const;
export type CastFace = (typeof CAST_FACES)[number];
const GOLD = rgb("#f2c14e"), GLASS = rgb("#c9f1f5");
/** Beards leave the mouth free. */
export function paintCastFace(kind: CastFace, g: ArtGrid, at: HeadPlace, hair: Rgb): void {
  const { width, side } = headSize(at), b = at.bottom, f = at.front, m = at.middle, dark = tone(hair, 0.88), strand = (x: number, y: number) => ((x * 3 + y) % 5 === 0 ? dark : hair);
  switch (kind) {
    case "walrus": if (side) g.softBox(at.left - 1, b + 2, f - 3, width + 2, 3, 4, 1, hair); else for (const [x, y, w] of [[-6, 3, 5], [1, 3, 5], [-3, 4, 6], [-7, 2, 3], [4, 2, 3]] as const) g.box(m + x, b + y, f + 1, w, 1, 1, y === 2 ? dark : hair); break;
    case "monocle": if (side) g.box(at.right, b + 4, f - 6, 1, 9, 6, (_x, y, z) => (y === b + 4 || y === b + 12 || z === f - 6 || z === f - 1 ? GOLD : null)); else g.box(m + 3, b + 4, f + 1, 5, 10, 1, (_x, _y, _z, u, v) => ((u === 0 || u === 4) && v > 0 && v < 9 ? GOLD : (v === 0 || v === 9) && u > 0 && u < 4 ? GOLD : u + v === 9 ? GLASS : null)).box(m + 8, b - 1, f + 1, 1, 6, 1, GOLD); break;
    case "goatee": g.softBox(m - 3, b - 3, f - 1, 6, 4, 3, 1, strand); if (!side) g.box(m - 4, b + 4, f + 1, 3, 1, 1, hair).box(m + 1, b + 4, f + 1, 3, 1, 1, hair); break;
  }
}
