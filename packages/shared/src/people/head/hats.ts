import { hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { COVERING_CAST_HATS, PAINT_CAST_HAT } from "../parts/castHats.js";
import type { Hat, PersonLook } from "../personLook.js";
import { paintCap, paintPicture, type CapPaint, type HeadPlace } from "./place.js";

const CREAM = rgb("#f8ecd4"), GOLD = rgb("#f2b93e"), DARK = rgb("#3a3346"), STRAW = rgb("#edbf55"), RED = rgb("#d8414f"), HORN = rgb("#f3e3c0"), PINK = rgb("#ff9db4");
/** Hats that press the hair flat. The others are worn on top of it. */
export const COVERING_HATS: ReadonlySet<Hat> = new Set<Hat>(["cap", "beanie", "hood", "wizard", "helmet", "straw", "beret", "fedora", "hard-hat", "chef", "hijab", "turban", "bandana", "horns", ...COVERING_CAST_HATS]);

/**
 * How far a brim may stand out toward the front, the sides and the back. The view comes from above, so every cube toward
 * the viewer hides more than one cube of the face: a sprite's head has a short brim on the side that is seen.
 */
const brimOf = ({ flat, side }: HeadPlace, wide: number) => ({ ahead: flat ? 2 : wide - 1, aside: side ? 2 : wide, behind: wide - 1 });

type CapPainter = (low: number, high: number, puff: number, paint: CapPaint, tucked?: boolean) => void;
/** Folds run from the crown to the shoulders and part on their way: where the first two begin and how far they spread per cube of height. */
const FOLDS = [[1.2, 0.2], [5, 0.24]] as const, NECK_LINE = 2, HEM = 0.4;
/** Cloth around the whole head with the face left open, and a little of the hair above it. From behind it shows folds, the neck and a hem. */
function veil(at: HeadPlace, high: number, puff: number, c: Rgb, hem: Rgb, cap: CapPainter): void {
  const { width, depth, side } = at, dark = tone(c, 0.8), light = tone(c, 1.12);
  const opening = (x: number, z: number, h: number, wider: number) => (side
    ? z > depth / 2 - 7.5 - wider && h < 16 + wider && h >= -wider
    : z > depth / 2 - 4 && Math.abs(x / (width / 2 - 0.4 + wider)) ** 3 + Math.abs((h - 8) / (9 + wider)) ** 3 < 1);
  const fold = (away: number, h: number) => {
    for (const [from, spread] of FOLDS) { const line = away - from - (high - h) * spread; if (Math.abs(line) < 0.6) return dark; if (line < 0 && line > -1.7) return light; } return c;
  };
  cap(-2, high, puff, (h, x, z) => {
    if (opening(x, z, h, 0)) return null;
    if (opening(x, z, h, 1.6)) return dark;
    return h < HEM ? hem : h < NECK_LINE ? dark : side ? fold(Math.abs(z + 2), h) : z < 0 ? fold(Math.abs(x), h) : c;
  }, true);
}

export function paintHat(grid: ArtGrid, look: PersonLook, hat: Hat, at: HeadPlace): void {
  const { left, right, bottom: b, back, front, middle: m, centre, width, depth, side } = at, c = look.hatColour ?? look.top, dark = tone(c, 0.78),
    light = tone(c, 1.14), trim = look.hatTrim ?? look.trim ?? CREAM, mid = Math.floor(centre);
  const cap: CapPainter = (low, high, puff, paint, tucked) => paintCap(grid, at, low, high, puff, paint, tucked);
  const brim = (y: number, wide: number, colour: Rgb, edge: Rgb) => {
    const { ahead, aside, behind } = brimOf(at, wide), w = width + aside * 2, d = depth + ahead + behind, round = Math.min(w, d) * 0.46;
    grid.roundTop(left - aside, b + y, back - behind, w, 1, d, round, (_x, _y, _z, u, _v, t) => (u === 0 || t === 0 || u === w - 1 || t === d - 1 ? edge : colour))
      .roundTop(left - aside, b + y - 1, back - behind, w, 1, d, round, edge);
  };
  switch (hat) {
    case "cap": {
      const peak = side ? 8 : 16;
      cap(16, 27, 2, (_h, x, z) => (Math.abs(Math.abs(side ? z : x) - 5) < 0.6 ? dark : c));
      grid.roundTop(m - peak / 2, b + 17, front + 1, peak, 2, at.flat ? 4 : 7, 3, dark).softBox(m - 3, b + 20, front + 1, 6, 4, 2, 1, trim);
      break;
    }
    case "beanie":
      cap(16, 27, 2.2, (h, x, z) => (h < 20 ? null : Math.floor((side ? z : x) + 40) % 5 === 0 ? dark : c));
      cap(16, 20, 2.8, (_h, x, z) => (Math.floor(x + z + 60) % 3 === 0 ? dark : light)); grid.ball(m, b + 29, centre, 4, 3.6, 4, trim); break;
    case "hood":
      veil(at, 26, 2.4, c, look.hatTrim ?? light, cap);
      for (let i = 0; i < 5; i += 1) grid.ball(m, b + 24 - i * 0.8, back - i * 0.7, 4 - i * 0.6, 3.2 - i * 0.4, 3, (x) => (Math.abs(x - m + 0.5) < 1 ? dark : c)); break;
    case "headset":
      cap(10, 26, 2.8, (h, x, z) => (Math.abs(z) < 1.6 && !grid.at(m + x - 0.5, b + h, centre + z - 0.5) ? DARK : null));
      for (const x of [left - 4, right + 1]) grid.softBox(x, b + 4, mid - 4, 3, 9, 7, 1, DARK).box(x < m ? x : x + 2, b + 6, mid - 2, 1, 5, 3, c);
      grid.box(left - 3, b + 3, mid + 2, 1, 2, Math.max(2, front - mid - 1), DARK).box(left - 3, b + 2, front - 1, 2, 3, 2, c);
      break;
    case "wizard": {
      brim(18, 6, dark, tone(c, 0.62));
      for (let i = 0; i < 24; i += 1) {
        const r = (1 - i / 26) ** 0.85, lean = Math.max(0, i - 9) * 0.32;
        grid.ball(m + lean, b + 19 + i, centre - i * 0.1, r * (width / 2 + 0.5), 1.3, r * (depth / 2 + 0.8), i < 4 ? trim : (x) => (x < m + lean - r * 5 ? light : c));
      }
      break;
    }
    case "helmet": {
      cap(5, 27, 2.2, (h, x, z) => {
        const open = side ? z > depth / 2 - 7 && h < 16 : z > depth / 2 - 3 && h < 16 && Math.abs(x) < width / 2 - 1;
        return open ? null : h === 16 || h === 5 ? dark : Math.abs(x) < 1 && h > 16 ? light : c;
      });
      for (const [z, up] of [[0.45, 28], [0.1, 30], [-0.3, 30], [-0.7, 28], [-1.05, 24]] as const) grid.ball(m, b + up, centre + (z * depth) / 2, 2, 3.6, 3, trim);
      break;
    }
    case "crown": {
      const wall = (x: number, z: number) => Math.abs(x) > width / 2 - 4 || Math.abs(z) > depth / 2 - 2.6,
        tooth = (x: number, z: number) => Math.abs(((Math.abs(x) > width / 2 - 4 ? z : x) + 42) % 5 - 2.5);
      grid.roundTop(left + 1, b + 23, back + 1, width - 2, 7, depth - 2, 3, (x, y, z) => {
        const h = y - b - 23, dx = x - m + 0.5, dz = z - centre + 0.5;
        return !wall(dx, dz) || (h > 3 && tooth(dx, dz) > 6 - h) ? null : h === 0 ? tone(GOLD, 0.8) : h === 3 ? tone(GOLD, 1.12) : GOLD;
      });
      grid.box(m - 1, b + 24, front, 2, 3, 1, RED);
      break;
    }
    case "bow":
      if (side) grid.softBox(m - 4, b + 22, mid - 3, 8, 6, 6, 2, c).box(m - 5, b + 23, mid - 1, 10, 4, 2, dark);
      else paintPicture(grid, ["..##.....##..", ".####...####.", "#####-X-#####", "#####XXX#####", "#####-X-#####", ".####...####.", "..##.....##.."], m + 4, b + 24, mid - 1, 4, { "#": c, "-": dark, X: light });
      break;
    case "flower":
      paintPicture(grid, [".##.##..", "#######.", "###oo##.", ".#oooo#.", "###oo###", "########", ".##..##."], right - 4, b + 19, at.flat ? front : mid + 3, 3, { "#": c, o: GOLD });
      break;
    case "cat-ears":
      for (const x of [left + 1, right - 8]) for (let i = 0; i < 7; i += 1)
        grid.box(x + (i >> 1), b + 22 + i, mid - 1, 7 - i, 1, 3, (_x, _y, _z, u, _v, t) => (t === 2 && u > 0 && u < 6 - i && i < 5 ? PINK : c));
      break;
    case "band": cap(15, 18, 2.6, (h) => (h === 15 ? dark : c)); break;
    case "straw": brim(18, 7, STRAW, tone(STRAW, 0.78)); cap(19, 28, 1.4, (h) => (h < 22 ? c : h % 3 === 0 ? tone(STRAW, 0.88) : tone(STRAW, 1.05))); break;
    case "beret":
      cap(17, 20, 1.8, () => dark);
      grid.ball(m - 2, b + 23, centre - 0.5, width / 2 + 4, 4.6, depth / 2 + 3.5, (x, y, z) => (y < b + 21 ? dark : y > b + 23 && ((x - m + 7) / 5) ** 2 + ((z - centre + 1) / 4) ** 2 < 1 ? light : c))
        .box(m - 3, b + 27, mid - 1, 2, 3, 2, dark);
      break;
    case "fedora": brim(18, 5, c, dark); cap(19, 28, 1, (h, x) => (h < 22 ? trim : h > 25 && Math.abs(x) < 2 ? dark : c)); break;
    case "hard-hat":
      brim(18, 3, c, dark); cap(18, 28, 2, (_h, x) => (Math.abs(x) < 2 ? light : Math.abs(Math.abs(x) - 6) < 0.6 ? dark : c));
      grid.softBox(m - 2, b + 21, front, 4, 4, 2, 1, trim); break;
    case "chef":
      cap(16, 23, 1.6, (h) => (h === 16 ? tone(CREAM, 0.8) : CREAM));
      grid.softBox(left - 2, b + 21, back - 1, width + 4, 11, depth + 2, 5, (x, y, z) => (y < b + 23 || (side ? z : x) % 6 === 2 ? tone(CREAM, 0.88) : CREAM)); break;
    case "hijab": {
      const hem = look.hatTrim ?? light, low = b - 5, deep = Math.min(depth, 12), z = back + (at.flat ? 0 : 3);
      veil(at, 24.5, 1.6, c, dark, cap);
      // It falls over the shoulders and is laid across the chest.
      grid.softBox(m - 9, low, z, 18, 6, deep, 3, (x, y, pz) => (y === low + 1 || y === low ? hem : (y - b + Math.abs(x - m) + (pz >> 3)) % 5 === 0 ? dark : c));
      break;
    }
    case "turban":
      cap(17, 28, 2.6, (h, x) => (Math.floor(h + Math.abs(x) * 0.55 + 20) % 4 === 0 ? dark : x < 0 ? light : c));
      grid.softBox(m - 2, b + 17, front + 1, 4, 5, 2, 1, trim); break;
    case "bandana":
      cap(16, 25, 1.7, (h, x, z) => (h < 18 ? dark : Math.floor(x + 40) % 7 < 2 && Math.floor(z + 41) % 6 < 2 ? CREAM : c));
      grid.box(right - 2, b + 13, back - 2, 5, 4, 2, dark).box(right + 1, b + 9, back - 2, 3, 5, 2, c); break;
    case "horns":
      cap(15, 26, 2, (h, x) => (h < 18 ? trim : Math.abs(x) < 1.5 ? dark : c));
      for (const s of [-1, 1]) for (let i = 0; i < 9; i += 1) {
        const thick = 2.4 - i * 0.18, x = m + s * (width / 2 + 1 + Math.min(i, 4) * 1.1);
        grid.ball(x, b + 20 + i * 1.3, centre, thick, 1.6, thick, i > 6 ? tone(HORN, 1.1) : mixRgb(HORN, DARK, i < 2 ? 0.25 : 0));
      }
      break;
    default: PAINT_CAST_HAT[hat](grid, at, c, trim);
  }
}
