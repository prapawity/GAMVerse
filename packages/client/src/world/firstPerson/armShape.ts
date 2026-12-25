import { ArtGrid, cellColour, mixRgb, PERSON_FRONT_LIGHT, personParts, toneRgb, type PersonLook, type Rgb } from "@gammyverse/shared";

// The own arm as one sees it from the eyes: the cloth of the figure, and a hand with fingers, which the figure itself
// is too small for. One cube is 1/32 m, as everywhere. The arm hangs down: the finger tips are lowest, the back of the
// hand looks to +z. Fingers are parts of their own with air between them, because that is what makes a hand of a block.

const WRIST_ROW = 8, SLEEVE_DEPTH = 5, SLEEVE_WIDTH = 6;
/** Longer than the arm of the figure, so that the end stays outside the picture when the hand is lifted. */
const SHOULDER_ROWS = 7;
/** Lengths of the four fingers in cubes, from the thumb outwards: first part, then the part with the nail. */
const FINGERS = [[2, 1.6], [2.3, 1.9], [2.1, 1.8], [1.6, 1.4]] as const;
/** From the middle of one finger to the next: a finger and the air beside it. */
const FINGER_PITCH = 1.42, FINGER_WIDE = 1.02, FINGER_DEEP = 1.3, PALM = { width: 5.9, rows: 4, depth: 2 } as const;
/** How far the fingers bend at the knuckles and in the middle; a stretched finger looks like a stick. */
const BEND_DEG = [10, 26] as const, THUMB_DEG = { away: 38, bend: 16 } as const;
/** A nail is at most a quarter lighter than the skin around it. */
const NAIL_LIGHTER = 1.22, NAIL_PALE = 0.12, NAIL_PINK = 0xffd9cc, KNUCKLE = 0.8, SECOND_TONE = 0.93;
/** The middle of the palm, in cubes from the middle of the finger tips. */
export const VIEW_PALM = [0, 6, 0] as const;

/** A piece of the arm: its grid is one unit per cell, `size` is what it measures in cubes, `hinge` the place of its upper middle, `turn` in degrees about x and z. */
export type ArmPart = { grid: ArtGrid; size: readonly [number, number, number]; hinge: readonly [number, number, number]; turn: readonly [number, number]; name: "palm" | "finger" | "thumb" | "nail" | "sleeve" };

/** Colours of sleeve and cuff along the figure's arm, from the wrist up; the skin where the sleeve is short. */
export function sleeveRows(look: PersonLook): Rgb[] {
  const parts = personParts(look, "round"), fore = parts.find((part) => part.joint === "foreR")!, upper = parts.find((part) => part.joint === "armR")!;
  const rows = ({ grid }: { grid: ArtGrid }, from: number) => Array.from({ length: grid.ny - from }, (_, i) => cellColour(grid.at(grid.nx >> 1, i + from, grid.nz - 1) || grid.at(grid.nx >> 1, i + from, grid.nz - 2)) || look.skin);
  // The lowest three rows of the forearm are the hand; the upper arm starts where the forearm ends.
  const arm = [...rows(fore, 3), ...rows(upper, 3)];
  return [...arm, ...Array<Rgb>(SHOULDER_ROWS).fill(arm.at(-1)!)];
}

export const nailColour = (skin: Rgb): Rgb => { const lighter = toneRgb(mixRgb(skin, NAIL_PINK, NAIL_PALE), 1); return brightness(lighter) > brightness(skin) * NAIL_LIGHTER ? toneRgb(skin, NAIL_LIGHTER) : lighter; };
export const brightness = (colour: Rgb): number => ((colour >> 16) & 255) * 0.299 + ((colour >> 8) & 255) * 0.587 + (colour & 255) * 0.114;
const block = (nx: number, ny: number, nz: number, colour: Rgb | ((x: number, y: number, z: number) => Rgb | null)) => new ArtGrid(nx, ny, nz, PERSON_FRONT_LIGHT).box(0, 0, 0, nx, ny, nz, typeof colour === "function" ? (x, y, z) => colour(x, y, z) : colour);
const RAD = Math.PI / 180;

/** `thumb` is the side of the thumb: -1 or 1 along x. */
export function viewArm(look: PersonLook, thumb: -1 | 1): ArmPart[] {
  const { skin } = look, sleeve = sleeveRows(look), nail = nailColour(skin), parts: ArmPart[] = [], knuckles = WRIST_ROW - PALM.rows, back = PALM.depth / 2;
  // Back of the hand, a little darker towards the knuckles, and a narrower wrist.
  parts.push({ name: "palm", grid: block(4, 4, 2, (_x, y) => (y === 0 ? toneRgb(skin, KNUCKLE) : skin)), size: [PALM.width, PALM.rows, PALM.depth], hinge: [0, WRIST_ROW, 0], turn: [0, 0] });
  parts.push({ name: "palm", grid: block(1, 1, 1, toneRgb(skin, SECOND_TONE)), size: [4, 1.2, PALM.depth], hinge: [0, WRIST_ROW + 1, 0], turn: [0, 0] });
  const limb = (name: "finger" | "thumb", root: readonly [number, number, number], [first, second]: readonly [number, number], wide: number, aside: number, bends: readonly [number, number], tone: number) => {
    const colour = toneRgb(skin, tone), middle = below(root, first, bends[0], aside), tip = bends[0] + bends[1];
    parts.push({ name, grid: block(1, 2, 1, colour), size: [wide, first + 0.25, FINGER_DEEP], hinge: root, turn: [bends[0], aside] }, { name, grid: block(1, 2, 1, colour), size: [wide, second, FINGER_DEEP], hinge: middle, turn: [tip, aside] });
    // The nail lies on the last part and is only seen from above.
    const base = below(middle, second - 0.95, tip, aside), up = lifted(base, FINGER_DEEP / 2 + 0.04, tip);
    parts.push({ name: "nail", grid: block(1, 1, 1, nail), size: [wide * 0.62, 0.8, 0.1], hinge: up, turn: [tip, aside] });
  };
  FINGERS.forEach((lengths, i) => limb("finger", [thumb * (1.5 - i) * FINGER_PITCH, knuckles + 0.1, back - FINGER_DEEP / 2], lengths, FINGER_WIDE, thumb * (1.5 - i) * 2.5, BEND_DEG, i % 2 ? SECOND_TONE : 1));
  limb("thumb", [thumb * (PALM.width / 2 - 0.35), WRIST_ROW - 1.1, 0], [2.1, 1.7], 1.2, thumb * THUMB_DEG.away, [THUMB_DEG.bend, 8], 0.97);
  parts.push({ name: "sleeve", grid: sleeveGrid(sleeve, skin), size: [SLEEVE_WIDTH, sleeve.length, SLEEVE_DEPTH], hinge: [0, WRIST_ROW + 0.8 + sleeve.length, 0], turn: [0, 0] });
  return parts;
}

function sleeveGrid(rows: readonly Rgb[], skin: Rgb): ArtGrid {
  const grid = new ArtGrid(SLEEVE_WIDTH, rows.length, SLEEVE_DEPTH, PERSON_FRONT_LIGHT), edge = (x: number, z: number) => (x === 0 || x === SLEEVE_WIDTH - 1) && (z === 0 || z === SLEEVE_DEPTH - 1);
  rows.forEach((colour, y) => { if (colour === skin) grid.box(1, y, 1, SLEEVE_WIDTH - 2, 1, SLEEVE_DEPTH - 2, skin); else grid.box(0, y, 0, SLEEVE_WIDTH, 1, SLEEVE_DEPTH, (x, _y, z) => (edge(x, z) ? null : colour)); });
  return grid;
}

type Place = readonly [number, number, number];
/** The end of a limb that hangs `length` down from `from`, bent forward to the palm and leaning aside. */
function below([x, y, z]: Place, length: number, bend: number, aside: number): Place {
  const down = Math.cos(bend * RAD) * length;
  return [x + Math.sin(aside * RAD) * down, y - Math.cos(aside * RAD) * down, z - Math.sin(bend * RAD) * length];
}
const lifted = ([x, y, z]: Place, by: number, bend: number): Place => [x, y - Math.sin(bend * RAD) * by, z + Math.cos(bend * RAD) * by];
