import { ArtGrid, cellColour, mixRgb, PERSON_FRONT_LIGHT, personParts, toneRgb, type PersonLook, type Rgb } from "@gammyverse/shared";

// The own arm as one sees it from the eyes: the cloth of the figure, and a hand with fingers, which the figure itself
// is too small for. One cube is 1/32 m, as everywhere. The arm hangs down: row 0 is the finger tips, the front is +z.

const WIDTH = 7, DEPTH = 5, HAND_ROWS = 7, NAIL = 0xffe9dc;
/** Longer than the arm of the figure, so that the end stays outside the picture when the hand is lifted. */
const SHOULDER_ROWS = 6;
/** Rows of the four fingers, from the thumb outwards. */
const FINGERS = [3, 4, 4, 3] as const;
/** The middle of the palm, in cubes from the grid's lower corner (x and z from its middle). */
export const VIEW_PALM = [0, 5, 0] as const;

/** Colours of sleeve and cuff along the figure's arm, from the wrist up; the skin where the sleeve is short. */
export function sleeveRows(look: PersonLook): Rgb[] {
  const parts = personParts(look, "round"), fore = parts.find((part) => part.joint === "foreR")!, upper = parts.find((part) => part.joint === "armR")!;
  const rows = ({ grid }: { grid: ArtGrid }, from: number) => Array.from({ length: grid.ny - from }, (_, i) => cellColour(grid.at(grid.nx >> 1, i + from, grid.nz - 1) || grid.at(grid.nx >> 1, i + from, grid.nz - 2)) || look.skin);
  // The lowest three rows of the forearm are the hand; the upper arm starts where the forearm ends.
  const arm = [...rows(fore, 3), ...rows(upper, 3)];
  return [...arm, ...Array<Rgb>(SHOULDER_ROWS).fill(arm.at(-1)!)];
}

/** `thumb` is the side of the thumb: -1 or 1 along x. */
export function viewArm(look: PersonLook, thumb: -1 | 1): ArtGrid {
  const sleeve = sleeveRows(look), grid = new ArtGrid(WIDTH, HAND_ROWS + sleeve.length, DEPTH, PERSON_FRONT_LIGHT), skin = look.skin, line = toneRgb(skin, 0.86), nail = mixRgb(skin, NAIL, 0.6);
  const first = thumb < 0 ? 2 : 1, back = 3;
  FINGERS.forEach((length, i) => {
    const x = thumb < 0 ? first + i : first + 3 - i, tone = i % 2 ? toneRgb(skin, 0.94) : skin;
    grid.box(x, 4 - length, 1, 1, length, 2, (_x, y, z) => (y === 4 - length && z === 2 ? nail : tone));
  });
  // Back of the hand with a line of knuckles, and the thumb beside it.
  grid.box(first, 4, 1, 4, 3, 2, (_x, y, z) => (y === 4 && z === 2 ? line : skin)).box(first, 5, back, 4, 2, 1, skin);
  grid.box(thumb < 0 ? first - 1 : first + 4, 3, 1, 1, 3, 2, (_x, y, z) => (y === 3 && z === 2 ? nail : toneRgb(skin, 0.97)));
  sleeve.forEach((colour, i) => {
    const bare = colour === skin, y = HAND_ROWS + i;
    if (bare) grid.box(first, y, 1, 4, 1, 3, skin);
    else grid.box(first - 1, y, 0, 6, 1, 5, (x, _y, z) => ((x === first - 1 || x === first + 4) && (z === 0 || z === 4) ? null : colour));
  });
  return grid;
}
