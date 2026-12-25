import { hexRgb as rgb, mixRgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { emptyHead, eyeColumns, headPlace, type HeadShape } from "../head/place.js";
import { EYE_COLOUR, type PersonLook } from "../personLook.js";

// Faces that lie over the usual one while somebody is sad or surprised. The usual eyes are 3 x 7 cubes, 5 above the chin.

const WHITE = rgb("#ffffff"), TEAR = rgb("#58c4f5"), LIP = rgb("#8c3b4b");
const EYE_LOW = 5, SIDE_EYE = 5;

/** Paints the same picture over both eyes, on the front or on the cheeks. `out` counts cubes away from the nose. */
function overEyes(look: PersonLook, shape: HeadShape, paint: (dot: (out: number, up: number, colour: number) => void) => void): ArtGrid {
  const grid = emptyHead(shape), at = headPlace(shape);
  if (at.side) for (const x of [at.left, at.right - 1]) {
    grid.box(x, at.bottom + EYE_LOW, at.front - SIDE_EYE, 1, 8, 3, look.skin);
    paint((out, up, colour) => { grid.set(x, at.bottom + up, at.front - SIDE_EYE + 2 - out, colour); });
  } else eyeColumns(at).forEach((x, i) => {
    grid.box(x, at.bottom + EYE_LOW, at.front, 3, 8, 1, look.skin);
    paint((out, up, colour) => { grid.set(i ? x + out : x + 2 - out, at.bottom + up, at.front, colour); });
  });
  return grid;
}
/** Lids that slope down at the outside, and a tear. */
export const sadGrid = (look: PersonLook, shape: HeadShape): ArtGrid => overEyes(look, shape, (dot) => {
  for (let out = 0; out < 3; out += 1) for (let up = 5; up < 11 - out; up += 1) dot(out, up, EYE_COLOUR);
  dot(0, 8, WHITE);
  for (const up of [2, 3, 4]) dot(2, up, TEAR);
  dot(1, 3, TEAR); dot(2, 4, WHITE);
  const brow = mixRgb(look.skin, EYE_COLOUR, 0.6);
  for (const [out, up] of [[-1, 14], [0, 14], [1, 14], [1, 13], [2, 13], [2, 12], [3, 12]] as const) dot(out, up, brow);
});
/** Wide open: more white around a small pupil. */
export const wideGrid = (look: PersonLook, shape: HeadShape): ArtGrid => overEyes(look, shape, (dot) => {
  for (let out = -1; out < 4; out += 1) for (let up = 4; up < 13; up += 1) {
    const corner = (out === -1 || out === 3) && (up === 4 || up === 12);
    if (!corner) dot(out, up, out === -1 || out === 3 || up === 4 || up === 12 ? EYE_COLOUR : WHITE);
  }
  for (const out of [0, 1]) for (const up of [7, 8, 9]) dot(out, up, EYE_COLOUR);
});
/** Corners of the mouth pulled down. */
export function frownGrid(look: PersonLook, shape: HeadShape): ArtGrid | null {
  if (shape.sideEyes) return null;
  const grid = emptyHead(shape), { bottom: b, front: f, middle: m } = headPlace(shape), lip = mixRgb(look.skin, LIP, 0.85);
  return grid.box(m - 2, b + 1, f, 4, 3, 1, look.skin).box(m - 1, b + 3, f, 2, 1, 1, lip).box(m - 2, b + 2, f, 1, 1, 1, lip).box(m + 1, b + 2, f, 1, 1, 1, lip);
}
