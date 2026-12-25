import { artNoise, mixRgb, type Rgb } from "@gammyverse/shared";
import type { MoodColours } from "./skyMood";

// The sky and its clouds as painted pictures. Row 0 of a picture is its top.

export type Picture = { width: number; height: number; data: Uint8Array };
export function dot(data: Uint8Array, at: number, colour: Rgb): void { data[at * 4] = (colour >> 16) & 255; data[at * 4 + 1] = (colour >> 8) & 255; data[at * 4 + 2] = colour & 255; data[at * 4 + 3] = 255; }

/** The dome reaches from the top of the sky to a little below the horizon. */
export const SKY = { topDeg: 90, bottomDeg: -10 } as const;
const STEPS = 90;
/** Where the colours of the mood lie, in degrees over the horizon: most of the change is low, where one looks. */
const COLOUR_DEG = [1, 5, 11, 19, 29, 41, 57, 80] as const;
const STEP_PX = 2;

/** From the light horizon to deep blue in many quiet steps, without specks that catch the eye. */
export function paintSky({ sky }: Pick<MoodColours, "sky">): Picture {
  const width = 4, height = STEPS * STEP_PX, data = new Uint8Array(width * height * 4);
  for (let step = 0; step < STEPS; step += 1) {
    const elevation = SKY.topDeg - ((step + 0.5) / STEPS) * (SKY.topDeg - SKY.bottomDeg);
    let upper = COLOUR_DEG.findIndex((deg) => deg >= elevation);
    if (upper < 0) upper = COLOUR_DEG.length - 1;
    const lower = Math.max(0, upper - 1), span = COLOUR_DEG[upper]! - COLOUR_DEG[lower]!, colour = span > 0 ? mixRgb(sky[lower]!, sky[upper]!, Math.min(1, Math.max(0, (elevation - COLOUR_DEG[lower]!) / span))) : sky[0]!;
    for (let i = 0; i < width * STEP_PX; i += 1) dot(data, step * STEP_PX * width + i, colour);
  }
  return { width, height, data };
}

/** One sheet with all shapes of clouds. */
export const CLOUD_SHEET = { columns: 2, rows: 4, widthPx: 112, heightPx: 44 } as const;
type Puff = { x: number; y: number; r: number };

/** Heaps of round heads over a softly waved bottom, light from the upper left, blue in the shade. */
export function paintCloudSheet({ cloud }: Pick<MoodColours, "cloud">): Picture {
  const { columns, rows, widthPx, heightPx } = CLOUD_SHEET, width = columns * widthPx, height = rows * heightPx, data = new Uint8Array(width * height * 4);
  for (let shape = 0; shape < columns * rows; shape += 1) {
    const left = (shape % columns) * widthPx, bottom = (Math.floor(shape / columns) + 1) * heightPx - 2, chance = (what: number) => artNoise(shape, what, 5, 31);
    // Later shapes are lower and longer.
    const flat = shape / (columns * rows - 1), high = 30 - flat * 15, reach = 36 + chance(1) * 6 - flat * 2, puffs: Puff[] = [];
    for (let row = 2; row >= 0; row -= 1) {
      const count = 3 + (2 - row) + Math.floor(chance(row + 2) * 2), wide = reach * (1 - row * 0.3);
      for (let i = 0; i < count; i += 1) {
        const along = count > 1 ? (i / (count - 1)) * 2 - 1 : 0, r = high * (0.3 + (1 - Math.abs(along)) * 0.16 + artNoise(shape, i, row, 8) * 0.1);
        puffs.push({ x: widthPx / 2 + along * (wide - r) + (artNoise(i, row, shape, 9) - 0.5) * 7 + (chance(9) - 0.5) * 10 * row, y: row * high * 0.27 + r * 0.45, r });
      }
    }
    // Low round bellies of different depth, so that no cloud is cut off by a ruler.
    const bellies = 3 + Math.floor(chance(12) * 2), wave = Array.from({ length: widthPx }, (_, px) => { const along = (px - widthPx / 2) / reach; return along * along * high * 0.34 + Math.abs(Math.sin((px / widthPx) * Math.PI * bellies + chance(13) * 3)) * high * 0.13; });
    for (const { x, y, r } of puffs) for (let py = Math.max(0, Math.floor(y - r)); py <= y + r && py < heightPx - 3; py += 1) for (let px = Math.max(1, Math.floor(x - r)); px <= x + r && px < widthPx - 1; px += 1) {
      const dx = (px + 0.5 - x) / r, dy = (py + 0.5 - y) / r;
      const overBottom = py - wave[px]!;
      if (dx * dx + dy * dy > 1 || overBottom < 0) continue;
      const light = dy * 0.9 - dx * 0.45 + (artNoise(px >> 1, py >> 1, shape) - 0.5) * 0.16;
      dot(data, (bottom - py) * width + left + px, overBottom < 3 ? cloud.shade : light > 0.28 ? cloud.light : light > -0.42 ? cloud.middle : cloud.shade);
    }
  }
  return { width, height, data };
}

export type CloudPlace = { shape: number; turnRad: number; elevationRad: number; widthRad: number };
/** Small flat clouds and large heaps low over the hills, where one looks; only a few small ones higher up, where a large one would hang over the head. */
const CLOUD_BELTS = [{ count: 11, elevationDeg: 12, spreadDeg: 2.5, widthDeg: 13, shapes: [4, 8] }, { count: 7, elevationDeg: 19, spreadDeg: 3, widthDeg: 28, shapes: [0, 5] }, { count: 5, elevationDeg: 33, spreadDeg: 5, widthDeg: 17, shapes: [3, 8] }] as const;
const RAD = Math.PI / 180;
export function cloudPlaces(): CloudPlace[] {
  return CLOUD_BELTS.flatMap(({ count, elevationDeg, spreadDeg, widthDeg, shapes: [from, to] }, belt) => Array.from({ length: count }, (_, i): CloudPlace => {
    const chance = (what: number) => artNoise(i, belt, what, 71);
    return { shape: from + Math.floor(chance(1) * (to - from)), turnRad: ((i + 0.2 + chance(2) * 0.6) / count) * Math.PI * 2, elevationRad: (elevationDeg + (chance(3) - 0.5) * 2 * spreadDeg) * RAD, widthRad: widthDeg * (0.75 + chance(4) * 0.5) * RAD };
  }));
}
