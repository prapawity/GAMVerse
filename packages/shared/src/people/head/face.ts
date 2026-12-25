import { hexRgb as rgb, mixRgb, toneRgb as tone } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { EYE_COLOUR, faceThings, type PersonLook } from "../personLook.js";
import { domeAt, emptyHead, eyeColumns, EYE_WIDTH, HEAD_HEIGHT, headPlace, type HeadPlace, type HeadShape } from "./place.js";

const WHITE = rgb("#ffffff"), BLUSH = rgb("#ff6f7d"), MOUTH = rgb("#b8485c"), LIP = rgb("#8c3b4b"), TONGUE = rgb("#ff8f9f"), THROAT = rgb("#7a2c44"), IRIS = rgb("#7d4a3c");
/** Eyes start this high above the chin and are EYE_HEIGHT cubes tall. */
const EYE_LOW = 5, EYE_HEIGHT = 7;
/** On the cheeks, for the view from the side: how far behind the face an eye begins, and its width. */
const SIDE_EYE = 5;

/** Neck and skull with ears and a small nose, which only the profile shows. */
export function paintSkull(grid: ArtGrid, look: PersonLook, at: HeadPlace): void {
  const { left, right, bottom: b, back, front: f, middle: m, centre, width, depth } = at, inner = tone(look.skin, 0.8), ear = Math.round(centre) - 2;
  for (let v = 0; v < HEAD_HEIGHT; v += 1) {
    const [domeX, domeZ] = domeAt(at, v + 0.5, HEAD_HEIGHT + 0.6), jaw = Math.max(0, 3 - v) * 0.6, halfW = (width / 2 - jaw) * domeX, halfD = (depth / 2 - jaw) * domeZ;
    grid.box(left, b + v, back, width, 1, depth, (x, _y, z) => (((x + 0.5 - m) / halfW) ** 4 + ((z + 0.5 - centre) / halfD) ** 4 <= 1.02 ? look.skin : null));
  }
  grid.box(m - 3, b - 1, back + 2, 6, 2, Math.min(6, depth - 4), tone(look.skin, 0.88));
  for (const x of [left - 1, right]) grid.box(x, b + 5, ear, 1, 5, 3, (_x, _y, _z, _u, v, t) => (v === 0 && t === 2 ? null : v > 0 && v < 4 && t === 1 ? inner : look.skin));
  if (at.side) grid.box(m - 2, b + 4, f + 1, 4, 2, 1, look.skin);
}

export function paintFace(grid: ArtGrid, look: PersonLook, at: HeadPlace): void {
  const { bottom: b, front: f, middle: m, left, right } = at, iris = look.eyes ?? IRIS, blush = mixRgb(look.skin, BLUSH, 0.42), brow = mixRgb(look.skin, look.hairStyle === "bald" ? EYE_COLOUR : tone(look.hair, 0.8), 0.7);
  const low = b + (faceThings(look).some((thing) => thing === "moustache" || thing.endsWith("beard")) ? 0 : 1);
  if (!at.side) {
    eyeColumns(at).forEach((x, i) => {
      grid.box(x, b + EYE_LOW, f, EYE_WIDTH, EYE_HEIGHT, 1, EYE_COLOUR).box(x, b + 10, f, 2, 2, 1, WHITE).box(x + 1, b + EYE_LOW, f, 2, 3, 1, iris);
      grid.box(x - (i ? 0 : 1), b + 15, f, EYE_WIDTH + 1, 2, 1, brow).box(i ? m + 7 : m - 10, b + 2, f, 3, 3, 1, blush);
      if (look.lashes) grid.box(i ? x + EYE_WIDTH : x - 1, b + 11, f, 1, 2, 1, EYE_COLOUR);
    });
    grid.box(m - 2, low + 2, f, 4, 1, 1, mixRgb(look.skin, LIP, 0.75)).box(m - 1, low + 1, f, 2, 1, 1, MOUTH);
  }
  if (at.flat) return;
  for (const x of [left, right - 1]) {
    // Eyes reach a little around the corner, so that a head seen half from the side still looks at somebody.
    if (at.side) grid.box(x, b + EYE_LOW, f - SIDE_EYE, 1, EYE_HEIGHT, 3, EYE_COLOUR).box(x, b + 10, f - 4, 1, 2, 2, WHITE).box(x, b + EYE_LOW, f - 4, 1, 3, 1, iris).box(x, b + 15, f - 5, 1, 2, 4, brow).box(x, b + 2, f - 7, 1, 3, 3, blush);
    else grid.box(x, b + EYE_LOW, f - 3, 1, EYE_HEIGHT, 2, EYE_COLOUR).box(x, b + 10, f - 3, 1, 2, 1, WHITE).box(x, b + 2, f - 4, 1, 3, 3, blush);
  }
  if (at.side) grid.box(left, low + 1, f - 2, right - left, 2, 3, (px, py, pz, _u, v, t) => (grid.at(px, py, pz) && v === 1 && t > 0 ? mixRgb(look.skin, LIP, 0.75) : null));
}

/** Skin over the eyes, and lashes: rows of a small picture, from the top, for the left eye; the right one is its mirror. */
function shutEyes(look: PersonLook, shape: HeadShape, lash: readonly string[], low: number): ArtGrid {
  const grid = emptyHead(shape), at = headPlace(shape), { bottom: b, front: f, left, right } = at, wide = lash[0]!.length;
  const line = (u: number, v: number) => lash[lash.length - 1 - v]![u] === "#";
  if (!at.side) eyeColumns(at).forEach((x, i) => {
    grid.box(x - (i ? 0 : 1), b + EYE_LOW, f, EYE_WIDTH + 1, EYE_HEIGHT, 1, look.skin).box(x - 1, b + low, f, wide, lash.length, 1, (_x, _y, _z, u, v) => (line(i ? wide - 1 - u : u, v) ? EYE_COLOUR : null));
  });
  if (!at.flat) for (const x of [left, right - 1]) {
    grid.box(x, b + EYE_LOW, f - SIDE_EYE, 1, EYE_HEIGHT, at.side ? 3 : 4, look.skin);
    grid.box(x, b + low, f - SIDE_EYE - (at.side ? 1 : -2), 1, lash.length, at.side ? wide : 2, (_x, _y, _z, _u, v, t) => (line(t, v) ? EYE_COLOUR : null));
  }
  // Somebody who lies on their back shows the narrow face from above.
  if (at.side) for (const x of [at.middle - 5, at.middle + 1]) grid.box(x, b + low, f, 4, 2, 1, EYE_COLOUR);
  return grid;
}
/** Closed eyes and an open mouth lie over the face; the figure shows them for moments. */
export const lidsGrid = (look: PersonLook, shape: HeadShape): ArtGrid => shutEyes(look, shape, ["#...#", ".###."], 7);
/** Eyes squeezed shut with joy. */
export const happyGrid = (look: PersonLook, shape: HeadShape): ArtGrid => shutEyes(look, shape, [".###.", "#...#"], 8);
export function mouthGrid(shape: HeadShape): ArtGrid | null {
  if (shape.sideEyes) return null;
  const grid = emptyHead(shape), { bottom: b, front: f, middle: m } = headPlace(shape);
  return grid.box(m - 2, b + 1, f, 4, 3, 1, THROAT).box(m - 1, b + 1, f, 2, 1, 1, TONGUE);
}
