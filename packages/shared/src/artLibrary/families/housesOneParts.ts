import type { Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid, ArtPaint } from "../../voxelArt/artGrid.js";
import type { ArtFinish } from "../artModelTypes.js";
import { rgb, tone } from "../materials.js";
import { colourFinish } from "./wallsCommon.js";
import { Painting } from "./wallsPainting.js";

// What the gates, landmarks and carpets of the team houses share: deep colours, big sunflowers and pictures that lie or stand.

export type Coloured = ArtFinish & { colour: Rgb };
export const BRASS_LIGHT = rgb("#ffcf4d"), BRASS_DARK = rgb("#c98a2b"), IRON = rgb("#3f4555"), STONE_LIGHT = rgb("#e4dccb");
/** Deep colours for things that people find their house by. */
export const DEEP = {
  gold: colourFinish("gold", "gold", "ทอง", "#e8a51c"), violet: colourFinish("violet", "violet", "ม่วง", "#7a4fc0"), orange: colourFinish("orange", "orange", "ส้ม", "#e07b1f"), green: colourFinish("green", "green", "เขียว", "#2f7a4a"),
  navy: colourFinish("navy", "navy", "กรมท่า", "#2b3f86"), petrol: colourFinish("petrol", "petrol blue", "น้ำเงินอมเขียว", "#1f6470"), red: colourFinish("red", "red", "แดง", "#b23a2a"), berry: colourFinish("berry", "berry", "แดงเบอร์รี่", "#a82c56"),
} as const satisfies Record<string, Coloured>;

/** How many cubes high one cube of the 2D picture is on an upright surface: a circle has to be this much taller to look round. */
const UPRIGHT = 4 / 3;
export type SunflowerLook = { petal: Rgb; petalDark: Rgb; heart: Rgb };
export const SUNFLOWER: SunflowerLook = { petal: rgb("#ffcb2e"), petalDark: rgb("#f0a01c"), heart: rgb("#5a2f16") };
export const ASTER: SunflowerLook = { petal: rgb("#b58bf0"), petalDark: rgb("#7a4fc0"), heart: rgb("#ffcf4d") };
/** Colour of a big flower at a place, counted from its middle; null outside. Few wide petals, a dark heart with a lighter ring. */
export function bloomAt(dx: number, dy: number, r: number, { petal, petalDark, heart }: SunflowerLook): Rgb | null {
  const PETALS = r > 11 ? 14 : 10, away = Math.hypot(dx, dy), turn = (Math.atan2(dy, dx) / (2 * Math.PI) + 1) * PETALS, edge = Math.abs((turn % 1) - 0.5) * 2;
  if (away > r * (1 - 0.2 * edge ** 2)) return null;
  if (away < r * 0.48) return away < r * 0.24 ? tone(heart, 0.7) : away > r * 0.4 ? tone(heart, 1.25) : heart;
  return Math.floor(turn) % 2 ? petalDark : petal;
}
/** A big flower that stands upright and looks at the viewer; it is `r` cubes wide on each side of its middle. */
export function standingBloom(grid: ArtGrid, cx: number, cy: number, z: number, r: number, look: SunflowerLook, thick = 3): void {
  const high = Math.ceil(r * UPRIGHT);
  for (let layer = 0; layer < thick; layer += 1) {
    const front = layer === thick - 1;
    grid.box(cx - r, cy - high, z + layer, r * 2, high * 2, 1, (_x, _y, _z, u, v) => { const dx = u + 0.5 - r, dy = (v + 0.5 - high) / UPRIGHT, colour = bloomAt(dx, dy, r, look); return front || colour === null ? colour : look.petalDark; });
  }
  grid.box(cx - r, cy - high, z + thick, r * 2, high * 2, 1, (_x, _y, _z, u, v) => { const dx = u + 0.5 - r, dy = (v + 0.5 - high) / UPRIGHT; return Math.hypot(dx, dy) < r * 0.36 ? bloomAt(dx, dy, r, look) : null; });
}

/** A picture that lies on the ground, seen from above. Its first row is the southern edge. */
export function lyingPicture(grid: ArtGrid, picture: Painting, x = 0, y = 0, z = 0): ArtGrid {
  return grid.box(x, y, z, picture.w, 1, picture.h, (_x, _y, _z, u, _v, t) => picture.at(u, picture.h - 1 - t));
}
/** An upright picture for the 2D view: drawn in the pixels one sees, stretched to the cubes they need. */
export function uprightPicture(picture: Painting): ArtPaint { return (_x, _y, _z, u, v) => picture.at(u, Math.floor((v * picture.h) / Math.ceil(picture.h * UPRIGHT))); }
export const uprightHeight = (rows: number) => Math.ceil(rows * UPRIGHT);

/** A five-pointed star around a middle. */
export function star(cx: number, cy: number, r: number, inner = r * 0.45): [number, number][] {
  return Array.from({ length: 10 }, (_, i) => { const angle = Math.PI / 2 + (i * Math.PI) / 5, reach = i % 2 ? inner : r; return [cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach]; });
}
/** A disc that faces the viewer and looks round in the 2D view. */
export function facingDisc(grid: ArtGrid, cx: number, cy: number, z: number, r: number, thick: number, paint: (dx: number, dy: number) => Rgb | null): void {
  const high = Math.ceil(r * UPRIGHT);
  grid.box(Math.round(cx - r), Math.round(cy - high), z, Math.ceil(r * 2), high * 2, thick, (_x, _y, _z, u, v) => { const dx = u + 0.5 - r, dy = (v + 0.5 - high) / UPRIGHT; return Math.hypot(dx, dy) <= r ? paint(dx, dy) : null; });
}
