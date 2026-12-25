import { hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { contrastRatio } from "../colours.js";
import { EYE_COLOUR, type PersonLook } from "../personLook.js";
import { emptyHead, eyeColumns, EYE_WIDTH, headPlace, type HeadPlace, type HeadShape } from "./place.js";

const WHITE = rgb("#ffffff"), EYE_WHITE = rgb("#fff4e6"), IRIS = rgb("#7d4a3c"), IRIS_LIT = rgb("#ffcf9a");
/** Eyes start this high above the chin and are EYE_HEIGHT cubes tall; brows lie above them. */
const EYE_LOW = 5, EYE_HEIGHT = 7, HIGHLIGHT = 10, BROW = 15;
/** On the cheeks, for the view from the side: how far behind the face an eye begins. */
const SIDE_EYE = 5;

/** Lashes on dark skin are darker than the eyes. */
const DARK_LASH = rgb("#150b1e");

/** Below this contrast between skin and eye a strip of eye white parts the two. */
const CLEAR_CONTRAST = 3;
export const needsEyeWhite = (skin: Rgb) => contrastRatio(skin, EYE_COLOUR) < CLEAR_CONTRAST;

/** Open eyes with brows and lashes. */
export function paintEyes(grid: ArtGrid, look: PersonLook, at: HeadPlace): void {
  const { bottom: b, front: f, left, right } = at, low = b + EYE_LOW, white = needsEyeWhite(look.skin), own = look.eyes ?? IRIS, iris = white ? mixRgb(own, IRIS_LIT, 0.34) : own;
  const brow = mixRgb(look.skin, look.hairStyle === "bald" ? EYE_COLOUR : tone(look.hair, 0.8), 0.7);
  if (at.side) {
    for (const x of [left, right - 1]) {
      const z = f - SIDE_EYE;
      grid.box(x, low, z, 1, EYE_HEIGHT, 3, EYE_COLOUR).box(x, b + HIGHLIGHT, z + 1, 1, 2, 2, WHITE).box(x, low, z + 1, 1, 3, 1, iris).box(x, b + BROW, z, 1, 2, 4, brow);
      if (white) grid.box(x, low, z + 3, 1, EYE_HEIGHT - 1, 1, EYE_WHITE);
    }
    return;
  }
  eyeColumns(at).forEach((x, i) => {
    const outer = i ? x + EYE_WIDTH : x - 1, inner = i ? x - 1 : x + EYE_WIDTH;
    grid.box(x, low, f, EYE_WIDTH, EYE_HEIGHT, 1, EYE_COLOUR).box(x, b + HIGHLIGHT, f, 2, 2, 1, WHITE).box(x + 1, low, f, 2, 3, 1, iris)
      .box(Math.min(x, outer), b + BROW, f, EYE_WIDTH + 1, 2, 1, brow);
    if (white) grid.box(inner, low, f, 1, EYE_HEIGHT - 1, 1, EYE_WHITE);
    // On the round head an eye goes around the corner of the face, so that somebody seen from the side still looks ahead.
    if (!at.flat) grid.box(outer, low, f, 1, EYE_HEIGHT, 1, EYE_COLOUR)
      .box(outer + (i ? 1 : -1), low, f - 1, 1, EYE_HEIGHT, 1, (_x, y) => (y < low + 3 ? iris : y > b + HIGHLIGHT ? WHITE : EYE_COLOUR));
    if (look.lashes) grid.box(outer, b + EYE_LOW + EYE_HEIGHT - 1, f, 1, 2, 1, EYE_COLOUR);
  });
}

/** Skin where the open eyes are, for faces that lie over the usual one. */
export function coverEyes(grid: ArtGrid, { skin }: PersonLook, at: HeadPlace): void {
  const { bottom, front: f, left, right } = at, low = bottom + EYE_LOW, high = EYE_HEIGHT + 1;
  if (at.side) { for (const x of [left, right - 1]) grid.box(x, low, f - SIDE_EYE, 1, high, EYE_WIDTH + 1, skin); return; }
  eyeColumns(at).forEach((x, i) => {
    grid.box(x - 1, low, f, EYE_WIDTH + 2, high, 1, skin);
    if (!at.flat) grid.box(i ? x + EYE_WIDTH + 1 : x - 2, low, f - 1, 1, high, 1, skin);
  });
}

/**
 * Lashes over covered eyes: rows of a small picture, from the top, for the left eye; the right one is its mirror.
 * Pictures lose every fourth row of cubes, so each row is two cubes high.
 */
const ROW = 2, LASHES_LOW = 6;
function shutEyes(look: PersonLook, shape: HeadShape, lash: readonly string[]): ArtGrid {
  const grid = emptyHead(shape), at = headPlace(shape), { bottom: b, front: f, left, right } = at, wide = lash[0]!.length, high = lash.length * ROW,
    colour = needsEyeWhite(look.skin) ? DARK_LASH : EYE_COLOUR;
  const line = (u: number, v: number) => (lash[lash.length - 1 - Math.floor(v / ROW)]![u] === "#" ? colour : null);
  coverEyes(grid, look, at);
  if (at.side) for (const x of [left, right - 1]) grid.box(x, b + LASHES_LOW, f - SIDE_EYE - 1, 1, high, wide, (_x, _y, _z, _u, v, t) => line(t, v));
  else eyeColumns(at).forEach((x, i) => { grid.box(x - 1, b + LASHES_LOW, f, wide, high, 1, (_x, _y, _z, u, v) => line(i ? wide - 1 - u : u, v)); });
  return grid;
}
/** Closed eyes lie over the face; the figure shows them for moments. */
export const lidsGrid = (look: PersonLook, shape: HeadShape): ArtGrid => shutEyes(look, shape, ["#...#", ".###."]);
/** Eyes squeezed shut with joy. */
export const happyGrid = (look: PersonLook, shape: HeadShape): ArtGrid => shutEyes(look, shape, [".###.", "#...#"]);
