import { toneRgb as tone } from "../../voxelArt/artColour.js";
import { ArtGrid, PERSON_FRONT_LIGHT } from "../../voxelArt/artGrid.js";
import type { Vec3 } from "../../figures/placement.js";
import { JOINTS } from "../personBody.js";
import type { PersonLook } from "../personLook.js";
import { HAND_SHAPES, type Hand, type HandShape } from "../personPose.js";
import { flipped } from "../pictureBlock.js";

// Hands that say something, for the 3D figure; pictures have their own (pictureHands.ts). They hang on the forearm of the standing person, so "down" is the way the forearm points.

/** Rows from the wrist to the finger tips; the thumb is on the side of the body. */
const PALM_ROWS = [".####", "#####", "#####", ".####", ".####", ".###."], FINGER_LONG = 4, THUMB_LONG = 6, WRIST = 1;
/** Palm against palm, tips up, a dark line between the two. */
const PRESSED_ROWS = ["..#..", ".#-#.", ".#-#.", "##-##", "##-##", "##-##", "##-##", "##-##"], PRESSED_AT: Vec3 = [-3.5, 17.5, 10.5];
/** Parts of the body keep an empty edge: it shows that nothing was cut off. */
const RIM = 1;
const SEAM = 0.72;

const block = (nx: number, ny: number, nz: number) => new ArtGrid(nx, ny, nz, PERSON_FRONT_LIGHT);
/** Drawn for the right hand: x grows away from the body. */
const SHAPES: Record<HandShape, (skin: number) => { grid: ArtGrid; from: Vec3 }> = {
  finger: (skin) => ({ grid: block(2, FINGER_LONG, 2).box(0, 0, 0, 2, FINGER_LONG, 2, skin), from: [-1, -WRIST - 1 - FINGER_LONG, -1] }),
  palm: (skin) => {
    const grid = block(5, PALM_ROWS.length, 2);
    PALM_ROWS.forEach((row, i) => [...row].forEach((sign, x) => { if (sign === "#") grid.box(x, PALM_ROWS.length - 1 - i, 0, 1, 1, 2, skin); }));
    return { grid, from: [-3, WRIST - PALM_ROWS.length, -1] };
  },
  // With the forearm pointing ahead the thumb points up.
  thumb: (skin) => ({ grid: block(5, 4, 3 + THUMB_LONG).box(0, 0, 0, 5, 4, 3, (_x, y) => (y === 0 ? tone(skin, 0.92) : skin)).box(1, 0, 3, 2, 3, THUMB_LONG, skin), from: [-2.5, -3, -1.5] }),
};

export type HandExtra = `${HandShape}${Hand}`;
export function handParts({ skin }: PersonLook) {
  const [px, py, pz] = JOINTS.palm;
  return HAND_SHAPES.flatMap((shape) => {
    const { grid, from: [x, y, z] } = SHAPES[shape](skin);
    return [{ joint: "foreR", only: `${shape}R`, grid, corner: [px + x, py + y, pz + z] }, { joint: "foreL", only: `${shape}L`, ...flipped({ grid, corner: [px + x, py + y, pz + z] }) }] as const satisfies readonly { joint: string; only: HandExtra; grid: ArtGrid; corner: Vec3 }[];
  });
}
export function pressedHands({ skin }: PersonLook) {
  const high = PRESSED_ROWS.length, grid = block(5 + RIM * 2, high + RIM, 3);
  PRESSED_ROWS.forEach((row, i) => [...row].forEach((sign, x) => { if (sign !== ".") grid.box(x + RIM, high - 1 - i, 0, 1, 1, 3, sign === "-" ? tone(skin, SEAM) : skin); }));
  return { joint: "body", only: "pressed", grid, corner: PRESSED_AT } as const;
}
