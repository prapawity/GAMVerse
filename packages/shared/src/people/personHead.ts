import type { ArtGrid } from "../voxelArt/artGrid.js";
import { hexRgb as rgb } from "../voxelArt/artColour.js";
import { paintFace, paintSkull } from "./head/face.js";
import { paintFaceThing } from "./head/faceThings.js";
import { portraitDetails, portraitHair } from "./head/portraitDetails.js";
import { paintHair, type HairShape } from "./head/hair.js";
import { HAIR_SHAPES } from "./head/hairStyles.js";
import { COVERING_HATS, paintHat } from "./head/hats.js";
import { emptyHead, headPlace, keepEyesFree, type HeadShape } from "./head/place.js";
import { faceThings, type PersonLook } from "./personLook.js";

export { happyGrid, lidsGrid } from "./head/eyes.js";
export { mouthGrid } from "./head/face.js";
export { HEAD_HEIGHT, headCorner, type HeadShape } from "./head/place.js";

const RIBBON = rgb("#e8604f");

export function headGrid(look: PersonLook, shape: HeadShape): ArtGrid {
  const grid = emptyHead(shape), at = headPlace(shape), hair = HAIR_SHAPES[look.hairStyle];
  paintSkull(grid, look, at);
  paintFace(grid, look, at);
  const face = grid.cells.slice();
  if (hair) paintHair(grid, look.hat && COVERING_HATS.has(look.hat) ? pressed(hair) : hair, look.hair, look.ribbon ?? RIBBON, at);
  keepEyesFree(grid, face, at);
  if (look.portraitId) portraitHair(grid, at, look.portraitId, face);
  for (const thing of faceThings(look)) paintFaceThing(grid, thing, look, at);
  if (look.hat) { const bare = grid.cells.slice(); paintHat(grid, look, look.hat, at); keepEyesFree(grid, bare, at); }
  if (look.portraitId) portraitDetails(grid, at, look.portraitId);
  return grid;
}

/** Under a hat hair lies flat, and only what hangs down is left of buns, curls and spikes. */
const HAT_LINE = 15;
const pressed = (hair: HairShape): HairShape => ({
  ...hair, crown: Math.min(hair.crown, 23.5), puff: Math.min(hair.puff, 1.5), swell: 0,
  ...(hair.more && {
    more: ({ ball, strand, tie }) => hair.more!({
      ball: (at, r, h) => { if (at[1] < HAT_LINE) ball(at, r, h); },
      tie: (at, r) => { if (at[1] < HAT_LINE) tie(at, r); },
      strand: (points, from, to) => { const hanging = points.filter(([, y]) => y < HAT_LINE); if (hanging.length > 1) strand(hanging, from, to); },
    }),
  }),
});
