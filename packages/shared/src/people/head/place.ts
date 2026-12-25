import type { Rgb } from "../../voxelArt/artColour.js";
import { ArtGrid, PERSON_FRONT_LIGHT } from "../../voxelArt/artGrid.js";
import { ART_LIFT } from "../../voxelArt/spriteBake.js";

// A head is painted for its size: the 3D figure has a round one, while the sprites use a shallow one from the front and
// a narrow one from the side, because a pixel character must show mostly its face (HEADS in personFigure.ts).
export type HeadShape = { width: number; depth: number; /** Eyes on the cheeks too, for the view from the side. */ sideEyes: boolean };

export const HEAD_HEIGHT = 22;
/** Room around the head for hair, hats and ears. */
const SPACE_X = 9, SPACE_BELOW = 10, SPACE_ABOVE = 22, SPACE_Z = 8;
/** A front head below this depth is a picture only: nobody sees its cheeks. */
const FLAT_DEPTH = 14;

/** Where things are on a head of this shape. `front` is the layer of the face, `right` the first column beside the head. */
export function headPlace({ width, depth, sideEyes }: HeadShape) {
  const left = SPACE_X, bottom = SPACE_BELOW, back = SPACE_Z;
  return { left, right: left + width, bottom, back, front: back + depth - 1, middle: left + width / 2, centre: back + depth / 2, top: bottom + HEAD_HEIGHT, width, depth, side: sideEyes, flat: !sideEyes && depth < FLAT_DEPTH };
}
export type HeadPlace = ReturnType<typeof headPlace>;
export const emptyHead = ({ width, depth }: HeadShape) => new ArtGrid(width + SPACE_X * 2, SPACE_BELOW + HEAD_HEIGHT + SPACE_ABOVE, depth + SPACE_Z * 2, PERSON_FRONT_LIGHT);
/** Corner of a head grid, seen from the neck: the middle of the head stands on the neck. */
export const headCorner = ({ width, depth }: HeadShape) => ({ x: -(width / 2 + SPACE_X), y: -SPACE_BELOW, z: -(depth / 2 + SPACE_Z) });
/** First columns of the two eyes, each EYE_WIDTH cubes wide. */
export const EYE_WIDTH = 3;
export const eyeColumns = ({ middle }: HeadPlace) => [middle - 7, middle + 4] as const;

/** Pictures are seen from above: what stands one cube before the face hides what lies this much lower. */
const HIDES_BELOW = 1 / ART_LIFT;
const EYES_LOW = 4.5, EYES_HIGH = 12.5, SIDE_EYES_DEEP = 6;
/** Takes away whatever was painted since `before` and would cover the eyes in a picture: long fringes, wide brims. */
export function keepEyesFree(grid: ArtGrid, before: Uint32Array, at: HeadPlace): void {
  if (!at.flat && !at.side) return;
  const { left, right, front, middle, bottom } = at, reach = SPACE_X;
  const clear = (x: number, z: number, ahead: number) => {
    const from = Math.ceil(bottom + EYES_LOW + ahead * HIDES_BELOW), to = Math.min(grid.ny, bottom + EYES_HIGH + ahead * HIDES_BELOW);
    for (let y = from; y < to; y += 1) { const i = (y * grid.nz + z) * grid.nx + x; grid.cells[i] = before[i]!; }
  };
  for (let ahead = 1; ahead <= reach; ahead += 1) {
    if (at.flat) for (let x = middle - 8; x < middle + 8; x += 1) { if (front + ahead < grid.nz) clear(x, front + ahead, ahead); }
    else for (let z = front - SIDE_EYES_DEEP; z <= front + 1; z += 1) { clear(left - ahead, z, ahead); clear(right - 1 + ahead, z, ahead); }
  }
}

/** Heads, hair and hats are widest at this height above the chin and close in a dome above it. */
export const EQUATOR = 12;
/**
 * How round a dome is: rounder across the view, where it makes the outline, than along it, where every step of one cube
 * would become a line in the picture.
 */
const ROUND_ACROSS = 2.7, ROUND_ALONG = 8, ROUND_SOLID = 3;
/** Never divide by a dome of width zero. */
const SHARP = 0.01;
/** Share of the full width (x) and depth (z) that a dome of this height still has at height h. */
export function domeAt(at: HeadPlace, h: number, high: number, low = EQUATOR): readonly [x: number, z: number] {
  if (h <= low) return [1, 1];
  const t = Math.min(1, (h - low) / (high - low)), reach = (power: number) => (1 - t ** power) ** (1 / power) || SHARP;
  return at.flat ? [reach(ROUND_ACROSS), reach(ROUND_ALONG)] : at.side ? [reach(ROUND_ALONG), reach(ROUND_ACROSS)] : [reach(ROUND_SOLID), reach(ROUND_SOLID)];
}

/** A rounded cap over the skull between two heights above the chin: the crown of a hat. `puff` is its thickness beside the skull. */
export function paintCap(grid: ArtGrid, at: HeadPlace, low: number, high: number, puff: number, paint: (h: number, x: number, z: number) => Rgb | null): void {
  const halfW = at.width / 2 + puff, halfD = at.depth / 2 + puff, x0 = Math.floor(at.middle - halfW), z0 = Math.floor(at.centre - halfD);
  for (let v = low; v < high; v += 1) {
    const [domeX, domeZ] = domeAt(at, v + 0.5, high, Math.max(low, EQUATOR));
    for (let z = z0; z < z0 + halfD * 2 + 1; z += 1) for (let x = x0; x < x0 + halfW * 2 + 1; x += 1) {
      const nx = Math.abs(x + 0.5 - at.middle) / halfW / domeX, nz = Math.abs(z + 0.5 - at.centre) / halfD / domeZ;
      if (nx * nx * nx + nz * nz * nz > 1) continue;
      const colour = paint(v, x - at.middle + 0.5, z - at.centre + 0.5);
      if (colour !== null) grid.set(x, at.bottom + v, z, colour);
    }
  }
}
/** A small picture seen from the front, `thick` cubes deep; (x, y) is its middle. Rows start at the top, "." is free. */
export function paintPicture(grid: ArtGrid, rows: readonly string[], x: number, y: number, z: number, thick: number, colours: Readonly<Record<string, Rgb>>): void {
  rows.forEach((row, v) => [...row].forEach((sign, u) => { if (sign !== ".") grid.box(x - (row.length >> 1) + u, y + (rows.length >> 1) - v, z, 1, 1, thick, colours[sign]!); }));
}
