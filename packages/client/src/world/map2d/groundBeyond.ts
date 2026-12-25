import { DEFAULT_MAP_SIZE_M, GROUND_TILE_M } from "@gammyverse/shared";
import type { GroundSource } from "../surfaces/groundJobs";

// Beyond its border the 2D map goes on: meadow, and every street, river and terrace that reaches the border.

/** The meadow, the waves and the paving look the same again after this distance, so a strip of this width can be laid side by side without a seam. */
const REPEAT_M = 32;
/** Round hills at the border reach this far beyond it. They belong to the map and are not repeated. */
const HILLS_REACH_M = GROUND_TILE_M;
/** So much of the surroundings is painted with the small picture of the map. */
export const SURROUNDINGS_M = HILLS_REACH_M + REPEAT_M;
/** What reaches the border goes on for this long: farther than one sees on a wide screen at the smallest zoom. */
const GOES_ON_M = 256;

/** The same ground with its surroundings. Only for painting: nobody can walk there. */
export function withSurroundings(source: GroundSource): GroundSource {
  const { width, depth } = source.dimensions ?? DEFAULT_MAP_SIZE_M;
  const floors = source.floors?.map((floor) => {
    if (floor.shape === "round" || floor.steps) return floor;
    const west = floor.x - floor.width / 2, east = floor.x + floor.width / 2, north = floor.z - floor.depth / 2, south = floor.z + floor.depth / 2;
    const [left, right] = [west <= -width / 2 ? west - GOES_ON_M : west, east >= width / 2 ? east + GOES_ON_M : east], [top, bottom] = [north <= -depth / 2 ? north - GOES_ON_M : north, south >= depth / 2 ? south + GOES_ON_M : south];
    return left === west && right === east && top === north && bottom === south ? floor : { ...floor, x: (left + right) / 2, width: right - left, z: (top + bottom) / 2, depth: bottom - top };
  });
  return { ...source, dimensions: { width: width + SURROUNDINGS_M * 2, depth: depth + SURROUNDINGS_M * 2 }, floors };
}

/** A piece of the small picture, from its share `from` to `to`, and where it lies on the screen. */
export type Stretch = { from: number; to: number; startPx: number; endPx: number };
/** Covers one direction of the screen: the picture itself, `sizeM` long, and beyond it its outermost strip again and again. */
export function stretchesAcross(startPx: number, sizeM: number, pxPerM: number, screenPx: number): Stretch[] {
  const endPx = startPx + sizeM * pxPerM, stripPx = REPEAT_M * pxPerM, strip = REPEAT_M / sizeM, stretches: Stretch[] = [];
  if (endPx > 0 && startPx < screenPx) stretches.push({ from: 0, to: 1, startPx, endPx });
  for (let i = Math.max(0, Math.floor((startPx - screenPx) / stripPx)); startPx - i * stripPx > 0; i += 1) stretches.push({ from: 0, to: strip, startPx: startPx - (i + 1) * stripPx, endPx: startPx - i * stripPx });
  for (let i = Math.max(0, Math.floor(-endPx / stripPx)); endPx + i * stripPx < screenPx; i += 1) stretches.push({ from: 1 - strip, to: 1, startPx: endPx + i * stripPx, endPx: endPx + (i + 1) * stripPx });
  return stretches;
}
