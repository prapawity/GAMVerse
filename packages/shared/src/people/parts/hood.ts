import { hexRgb as rgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { bothSides, crown, earPlaces, towardViewer, type CubePaint, type HeadPlace } from "./headPlace.js";

// A costume's hood: a soft shell that closes at the neck, so that shoulders and arms show below it. The person's own face
// always looks out of it.

export const INK = rgb("#2d2140"), WHITE = rgb("#fff8ec"), GOLD = rgb("#f2c14e");
const LOW = -1, FACE_WIDE = 9.8, FACE_HIGH = 10.2, FACE_MIDDLE = 6, CREASE = 0.45, NECK_ROWS = 2;
type Hood = {
  paint: CubePaint; /** Colour of the edge around the face. */ rim: Rgb; out?: number; high?: number; /** Rows of the dark line at the neck,
  or what is there instead. */ neck?: CubePaint | Rgb,
};

/** The first layer from which the face looks out. From the side the eye must be free too. */
export const opening = ({ front, side }: HeadPlace) => front - (side ? 7 : 2);

export function hood(g: ArtGrid, at: HeadPlace, { paint, rim, out = 2.2, high = 26, neck }: Hood): void {
  const open = opening(at), b = at.bottom;
  const inFace = (x: number, y: number, grow: number) => {
    const u = (at.side ? 0 : Math.abs(x - at.middle + 0.5)) / (FACE_WIDE + grow), v = Math.max(0, y - b - FACE_MIDDLE) / (FACE_HIGH + grow);
    return u ** 4 + v ** 4 < 1;
  };
  crown(g, at, LOW, high, (x, y, z) => {
    if (z > open && inFace(x, y, 0)) return null;
    if (y < b + NECK_ROWS && z <= open) return neck === undefined ? tone(paint(x, y, z) ?? rim, CREASE) : typeof neck === "number" ? neck : neck(x, y, z);
    return z > open - 2 && inFace(x, y, 1.6) ? rim : paint(x, y, z);
  }, out, true);
}

/** The creature's own small eyes, high on the hood. */
export function hoodEyes(g: ArtGrid, at: HeadPlace, height: number, apart: number, colour = INK): void {
  const z = at.front + 2, y = at.bottom + height;
  if (at.side) bothSides((s) => { g.box(s < 0 ? at.left - 2 : at.right + 1, y, z - 5, 1, 3, 2, colour).box(s < 0 ? at.left - 2 : at.right + 1, y + 2, z - 5, 1, 1, 1, WHITE); });
  else for (const x of [at.middle - apart - 2, at.middle + apart]) g.box(x, y, z, 2, 3, 1, colour).box(x, y + 2, z, 1, 1, 1, WHITE);
}
/** Seen from the side, a broad snout would be a tall block: the view from above shows its whole width. */
export function snout(g: ArtGrid, at: HeadPlace, colour: Rgb, nose: Rgb, out: number, wide = 8, low = 17, high = 5): void {
  const w = at.side ? Math.min(wide, 4) : wide;
  g.softBox(at.middle - w / 2, at.bottom + low, at.front + 1, w, high, out, at.side ? 1 : 2, colour).box(at.middle - 1, at.bottom + low + high - 2, at.front + out, 2, 2, 1, nose);
}

/** Rows of an ear from its tip; "o" is the lighter inside. Ears face the viewer from the front and from the side. */
export function ears(g: ArtGrid, at: HeadPlace, rows: readonly string[], low: number, apart: number, colour: Rgb, inside: Rgb, thick = 4): void {
  const { box } = towardViewer(g, at), wide = rows[0]!.length;
  for (const u of earPlaces(at, apart)) rows.forEach((row, v) => [...row].forEach((sign, i) => {
    if (sign === ".") return;
    // The right ear is the mirror of the left one.
    const x = u - (wide >> 1) + (u > 0 ? wide - 1 - i : i), y = low + rows.length - 1 - v;
    box(x, y, 1, 1, thick, colour);
    if (sign === "o") { if (at.side) box(x, y, 1, 1, thick + 2, inside); else g.set(at.middle + x, at.bottom + y, Math.round(at.centre) + (thick >> 1), inside); }
    if (sign === "#") return;
    if (sign === "x") box(x, y, 1, 1, thick, INK);
  }));
}
export function feelers(g: ArtGrid, at: HeadPlace, colour: Rgb, tip: Rgb, radius = 2.2, glow: 0 | 2 = 0): void {
  const { bar, ball } = towardViewer(g, at), spread = at.side ? [4, 7] as const : [4, 9] as const;
  bothSides((s) => { bar(s * spread[0], 24, s * spread[1], 32, 1, colour); ball(s * spread[1], 34, radius, tip, glow); });
}
