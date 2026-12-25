import { hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { PAINT_CAST_FACE } from "../parts/castFaces.js";
import type { FaceThing, PersonLook } from "../personLook.js";
import { needsEyeWhite } from "./eyes.js";
import { eyeColumns, type HeadPlace } from "./place.js";

const FRAME = rgb("#4a2f5c"), GOLD = rgb("#e8a83a"), SHADE = rgb("#2a2440"), DARK = rgb("#3a3346"), GLASS = rgb("#d8f1ff"), CLOTH = rgb("#8fd0ea"), FRECKLE = rgb("#a0522d");

/** Width of a lens with its frame: the eye, a strip of glass and two edges; on dark skin also the white of the eye. */
const LENS = 6, LENS_WITH_WHITE = 7;

export function paintFaceThing(grid: ArtGrid, thing: FaceThing, look: PersonLook, at: HeadPlace): void {
  const { bottom: b, front: f, middle: m, left, right, side } = at, [leftEye, rightEye] = eyeColumns(at), hairy = tone(look.hair, 0.95), shaded = tone(look.hair, 0.8), width = right - left;
  /** Frames stand one cube before the eyes, with a strip of bright glass beside each eye. */
  const lens = (frame: Rgb, high: number, dark: boolean, round: boolean) => {
    // Pictures are seen from above, where the frame covers what lies one cube lower.
    const wide = needsEyeWhite(look.skin) ? LENS_WITH_WHITE : LENS, low = at.flat || side ? 5 : 4, rim = b + low + high - 4, ear = Math.round(at.centre);
    const glass = (x: number, z: number, w: number, d: number) => {
      if (!dark) grid.box(x, b + 5, z, w, 8, d, (px, py, pz) => ((grid.at(px, py, pz) & 0xffffff) === look.skin ? mixRgb(look.skin, GLASS, 0.6) : null));
    };
    const pane = (u: number, v: number): Rgb | null => {
      const end = u === 0 || u === wide - 1, edge = v === 0 || v === high - 1;
      return round && end && edge ? null : end || edge ? frame : dark ? (v > high - 4 && u < 3 ? tone(SHADE, 1.25) : SHADE) : null;
    };
    if (side) for (const [x, cheek] of [[left - 1, left], [right, right - 1]] as const) {
      glass(cheek, f - 6, 1, 4);
      grid.box(x, b + low, f - 7, 1, high, wide, (_x, _y, _z, _u, v, t) => pane(t, v)).box(x, rim, ear - 2, 1, 1, f - 5 - ear, frame);
    } else {
      glass(leftEye - 1, f, 4, 1); glass(rightEye, f, 4, 1);
      for (const x of [leftEye - 2, rightEye + 5 - wide]) grid.box(x, b + low, f + 1, wide, high, 1, (_x, _y, _z, u, v) => pane(u, v));
      grid.box(leftEye - 2 + wide, rim, f + 1, rightEye - leftEye + 7 - wide * 2, 1, 1, frame);
      if (!at.flat) for (const x of [left - 1, right]) grid.box(x, rim, ear, 1, 1, f - ear - 1, frame).box(x < m ? left : right - 2, rim, f - 1, 2, 1, 2, frame);
    }
  };
  /** Hair on jaw and lip with the mouth left free; `long` cubes hang below the chin. */
  const beard = (long: number) => {
    const reach = side ? 10 : at.flat ? 5 : 9, top = (away: number) => (side ? 5 : away > width / 2 - 2 ? 9 : away > 6 ? 5 : away > 3 ? 4 : 0);
    grid.softBox(left - 1, b - long, f - reach, width + 2, 10 + long, reach + 2, 3, (x, y, z) => {
      const away = Math.abs(x - m + 0.5), v = y - b, behind = f - z, narrow = v < -1 ? (-1 - v) * 1.1 : 0;
      if (side ? v > (behind > 5 ? 9 : behind > 1 ? 4 : 1) && !(v === 4) : v > top(away) && !(v === 4 && z > f - 2)) return null;
      return away > width / 2 + 1 - narrow - (v < 0 ? 2 : 0) || (v < 0 && behind > 6 + v) ? null : (x + (y >> 2)) % 4 === 0 ? shaded : hairy;
    });
  };
  switch (thing) {
    case "glasses": lens(look.frame ?? FRAME, 9, false, false); break;
    case "round-glasses": lens(look.frame ?? GOLD, 9, false, true); break;
    case "shades": lens(look.frame ?? rgb("#1b1730"), 8, true, false); break;
    case "beard": beard(2); break;
    case "long-beard": beard(8); break;
    case "moustache":
      if (side) for (const x of [left + 1, right - 4]) grid.box(x, b + 3, f, 3, 2, 2, hairy);
      else grid.box(m - 4, b + 4, f + 1, 8, 2, 1, hairy).box(m - 6, b + 2, f + 1, 3, 3, 1, hairy).box(m + 3, b + 2, f + 1, 3, 3, 1, hairy);
      break;
    case "stubble":
      grid.shape(left, b, f - 6, width, 5, 7, null, (x, y, z) => (((grid.at(x, y, z) & 0xffffff) === look.skin && (Math.abs(x - m + 0.5) > 3 || y < b + 2)) ? mixRgb(look.skin, look.hair, 0.24) : null));
      break;
    case "freckles":
      if (side) for (const x of [left, right - 1]) grid.box(x, b + 4, f - 4, 1, 1, 1, FRECKLE).box(x, b + 3, f - 2, 1, 1, 1, FRECKLE);
      else for (const [x, y] of [[-9, 5], [-7, 3], [-4, 4], [3, 4], [6, 3], [8, 5]] as const) grid.box(m + x, b + y - 1, f, 1, 2, 1, mixRgb(look.skin, FRECKLE, 0.6));
      break;
    case "mask":
      grid.softBox(left - 1, b - 1, f - 6, width + 2, 6, 8, 2, (_x, y) => (look.extra ? (y === b + 4 ? tone(look.extra, 0.8) : look.extra) : y === b + 4 ? tone(CLOTH, 0.85) : CLOTH));
      break;
    case "eyepatch":
      if (side) grid.box(left - 1, b + 5, f - 5, 1, 7, 4, DARK).box(left - 1, b + 12, at.back + 2, 1, 2, f - at.back - 3, DARK);
      else grid.box(leftEye - 1, b + 5, f + 1, 5, 7, 1, DARK).box(left, b + 12, f + 1, width, 2, 1, DARK);
      break;
    default: PAINT_CAST_FACE[thing](grid, at, look.hair);
  }
}
