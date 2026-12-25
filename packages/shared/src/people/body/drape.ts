import type { Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { CHEST, TRUNK } from "./measures.js";

const { x: cx, z: cz } = TRUNK, back = cz + CHEST.back, SHOULDER = 21;
/** How far a cape is wider and stands away at its hem. */
const HEM_OUT = 3, HEM_AWAY = 3;

/** In pictures from the side the near edge of a wide cape would hang below the shoes. */
const HALF_IN_PROFILE = 6;

/** Cloth from the shoulders down to `low`: it lies on the back above and swings out in a soft curve below. */
export function drape(g: ArtGrid, low: number, profile: boolean, paint: (x: number, y: number) => Rgb | null): void {
  for (let y = low; y < SHOULDER; y += 1) {
    const down = (SHOULDER - y) / (SHOULDER - low), half = profile ? HALF_IN_PROFILE : 8 + Math.round(down * HEM_OUT), away = Math.round(down ** 1.7 * HEM_AWAY);
    g.box(cx - half, y, back - 1 - away, half * 2, 1, 2, (x) => paint(x, y));
  }
}
/** Two straps over the shoulders of what is carried on the back. */
export function straps(g: ArtGrid, colour: Rgb): void {
  for (const x of [cx - 6, cx + 4]) g.box(x, 11, cz + 4, 2, 9, 1, colour).box(x, 20, back, 2, 1, 9, colour);
}
