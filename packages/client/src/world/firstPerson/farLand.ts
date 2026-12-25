import { artNoise, mixRgb, toneRgb, type Rgb } from "@gammyverse/shared";
import type { FarLand } from "./skyMood";
import { dot, type Picture } from "./skyPicture";

// Trees and hills around the map, painted on upright rings. Row 0 of a picture is its top; it repeats sideways.

export type FarRing = { distanceM: number; heightM: number; bottomM: number; pxPerM: number; widthPx: number };
/** From near to far. The first row stands where the meadow around the map ends (48 m), so its edge is never seen. */
export const FAR_RINGS = {
  trees: { distanceM: 38, heightM: 9, bottomM: -0.6, pxPerM: 8, widthPx: 1024 },
  hills: { distanceM: 105, heightM: 26, bottomM: -3, pxPerM: 4, widthPx: 1024 },
  mountains: { distanceM: 270, heightM: 74, bottomM: -8, pxPerM: 1.25, widthPx: 1024 },
} as const satisfies Record<string, FarRing>;
export type FarLayer = keyof typeof FAR_RINGS;
export const picturePx = (ring: FarRing) => ({ width: ring.widthPx, height: Math.ceil(ring.heightM * ring.pxPerM) });

const TAU = Math.PI * 2;
class Canvas {
  readonly data: Uint8Array;
  constructor(readonly width: number, readonly height: number) { this.data = new Uint8Array(width * height * 4); }
  /** `up` counts from the ground. Sideways the picture goes round. */
  dot(x: number, up: number, colour: Rgb): void {
    const y = this.height - 1 - Math.floor(up);
    if (y < 0 || y >= this.height) return;
    dot(this.data, y * this.width + (((Math.floor(x) % this.width) + this.width) % this.width), colour);
  }
  picture(): Picture { return { width: this.width, height: this.height, data: this.data }; }
}

/** A round tree in three tones, light from the north-west. */
function roundTree(canvas: Canvas, x: number, base: number, size: number, land: FarLand, seed: number): void {
  const trunk = Math.max(2, Math.round(size * 0.16)), crown = Math.round(size * 0.34), middle = base + Math.round(size * 0.64);
  for (let up = 0; up < size * 0.5; up += 1) for (let w = -trunk; w < trunk; w += 1) canvas.dot(x + w, base + up, w < -trunk / 3 ? land.trunk : toneRgb(land.trunk, 0.8));
  for (let dy = -crown; dy <= crown; dy += 1) for (let dx = -crown; dx <= crown; dx += 1) {
    const ragged = (artNoise((dx + seed * 31) >> 1, dy >> 1, 4) - 0.5) * 0.22, d = Math.hypot(dx / (crown * 1.12), dy / crown) + ragged;
    if (d > 1) continue;
    // Leaves hang in clumps, so the light falls on each clump by itself.
    const clump = artNoise((dx + 90 + seed * 7) >> 2, (dy + 90) >> 2, seed), light = (dy - dx * 0.6) / crown + (clump - 0.5) * 0.9;
    canvas.dot(x + dx, middle + dy, light > 0.42 ? land.light : light > -0.35 ? land.middle : land.dark);
  }
}

/** A fir with its branches in steps. */
function fir(canvas: Canvas, x: number, base: number, size: number, land: FarLand, seed: number): void {
  const steps = 5, high = Math.round(size * 1.08), trunk = Math.max(1, Math.round(size * 0.07));
  for (let up = 0; up < size * 0.2; up += 1) for (let w = -trunk; w < trunk; w += 1) canvas.dot(x + w, base + up, land.trunk);
  for (let up = Math.round(size * 0.12); up < high; up += 1) {
    const share = (up - size * 0.12) / (high - size * 0.12), inStep = (share * steps) % 1, half = Math.max(1, Math.round(size * 0.3 * (1 - share) + size * 0.09 * (1 - inStep) * (1 - share * 0.6)));
    for (let dx = -half; dx <= half; dx += 1) canvas.dot(x + dx, base + up, inStep < 0.22 ? land.dark : dx < -half * 0.25 && artNoise(dx >> 1, up >> 1, seed) > 0.3 ? land.light : land.middle);
  }
}

/** Two rows of trees and a hedge at their feet, closed enough that the end of the meadow never shows. */
export function paintTreeRow(land: FarLand, { width, height } = picturePx(FAR_RINGS.trees)): Picture {
  const canvas = new Canvas(width, height), behind: FarLand = { dark: toneRgb(land.dark, 0.88), middle: land.dark, light: mixRgb(land.dark, land.middle, 0.6), trunk: toneRgb(land.trunk, 0.8) };
  for (const [row, tones, count, shift] of [[0, behind, 30, 0.5], [1, land, 22, 0]] as const) for (let i = 0; i < count; i += 1) {
    const chance = (what: number) => artNoise(i, row, what, 23), x = ((i + shift + (chance(1) - 0.5) * 0.7) / count) * width, size = height * (0.5 + chance(2) * 0.32);
    (chance(3) > 0.68 ? fir : roundTree)(canvas, Math.round(x), 4, Math.round(size), tones, i + row * 50);
  }
  for (let x = 0; x < width; x += 1) {
    const bush = 11 + Math.round(5 * Math.abs(Math.sin((x / width) * TAU * 19)) + 3 * Math.abs(Math.sin((x / width) * TAU * 31 + 1)) + artNoise(x >> 2, 1, 3) * 3);
    for (let up = 0; up < bush; up += 1) canvas.dot(x, up, bush - up < 3 ? land.light : up < 4 ? land.dark : artNoise(x >> 1, up >> 1, 6) > 0.72 ? land.dark : land.middle);
  }
  return canvas.picture();
}

/** The line of the hills: a few waves that fit the width, so that the picture meets itself. */
const ridge = (x: number, width: number, shares: readonly (readonly [number, number, number])[]) => shares.reduce((sum, [waves, size, shift]) => sum + size * Math.sin((x / width) * TAU * waves + shift), 0);

/** Hills with woods and clearings, and single trees standing out on their backs. */
export function paintHills(land: FarLand, { width, height } = picturePx(FAR_RINGS.hills)): Picture {
  const canvas = new Canvas(width, height);
  const slope = (shift: number, level: number, tones: { top: Rgb; body: Rgb; wood: Rgb }) => {
    const topAt = (x: number) => Math.round(height * (level + ridge(x, width, [[3, 0.1, shift], [7, 0.05, shift * 2.3], [13, 0.02, shift]])));
    for (let x = 0; x < width; x += 1) {
      const top = topAt(x);
      for (let up = 0; up < top; up += 1) {
        const wooded = artNoise((x + shift * 40) >> 4, up >> 3, 5) + artNoise(x >> 2, up >> 2, 7) * 0.45 > 0.78;
        canvas.dot(x, up, top - up <= 2 ? tones.top : wooded ? (artNoise(x >> 1, up >> 1, 2) > 0.7 ? tones.body : tones.wood) : tones.body);
      }
    }
    for (let i = 0; i < 46; i += 1) if (artNoise(i, shift * 9, 1) > 0.35) { const x = Math.round((i / 46) * width + artNoise(i, 2, shift) * 14); fir(canvas, x, topAt(x) - 3, 9 + Math.round(artNoise(i, 5, shift) * 9), { dark: tones.wood, middle: tones.wood, light: tones.body, trunk: tones.wood }, i); }
  };
  slope(1, 0.66, { top: mixRgb(land.light, land.middle, 0.5), body: mixRgb(land.middle, land.light, 0.25), wood: land.middle });
  slope(4, 0.4, { top: land.light, body: land.middle, wood: land.dark });
  return canvas.picture();
}

/** Far mountains in two rows, with light on their western sides. */
export function paintMountains(land: FarLand, { width, height } = picturePx(FAR_RINGS.mountains)): Picture {
  const canvas = new Canvas(width, height);
  for (const [shift, level, body, lit] of [[2, 0.6, land.middle, land.light], [5, 0.38, land.dark, land.middle]] as const) {
    // The line of the ridge is asked for at every dot, so it is worked out once per column.
    const tops = Float32Array.from({ length: width }, (_, x) => height * (level + ridge(x, width, [[5, 0.15, shift], [11, 0.08, shift * 1.7], [23, 0.04, shift * 3], [47, 0.015, shift]])));
    const topAt = (x: number) => tops[((Math.round(x) % width) + width) % width]!;
    for (let x = 0; x < width; x += 1) {
      const top = Math.round(tops[x]!);
      for (let up = 0; up < top; up += 1) {
        // The edge between light and shade runs down the slope to the east, as a ridge does.
        const down = top - up, at = x - down * 0.7 + (artNoise(x >> 1, up >> 2, 3) - 0.5) * 5, sunny = topAt(at + 4) > topAt(at - 4);
        canvas.dot(x, up, sunny && down < height * 0.34 - artNoise(x >> 2, up >> 2, 3) * 9 ? lit : body);
      }
    }
  }
  return canvas.picture();
}

/** A closed path around the map at `distanceM` with round corners, and the way along it to every point. Coordinates count from the middle of the map. */
export function ringPath(mapWidthM: number, mapDepthM: number, distanceM: number, cornerSteps = 10): { x: number; z: number; alongM: number }[] {
  const halfX = mapWidthM / 2, halfZ = mapDepthM / 2, points: { x: number; z: number; alongM: number }[] = [];
  for (const [sx, sz, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) for (let i = 0; i <= cornerSteps; i += 1) {
    const angle = ((from + i / cornerSteps) * Math.PI) / 2, x = sx * halfX + Math.cos(angle) * distanceM, z = sz * halfZ + Math.sin(angle) * distanceM, last = points.at(-1);
    points.push({ x, z, alongM: last ? last.alongM + Math.hypot(x - last.x, z - last.z) : 0 });
  }
  const first = points[0]!, last = points.at(-1)!;
  points.push({ x: first.x, z: first.z, alongM: last.alongM + Math.hypot(first.x - last.x, first.z - last.z) });
  return points;
}
