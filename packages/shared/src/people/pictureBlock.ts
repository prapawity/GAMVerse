import type { Facing } from "../figures/figure.js";
import type { Vec3 } from "../figures/placement.js";
import { ArtGrid, LINED, PERSON_FRONT_LIGHT } from "../voxelArt/artGrid.js";
import type { Rgb } from "../voxelArt/artColour.js";

// Small models that are drawn for a picture: x to the right of the picture, y up, z toward the viewer.

export type Block = { grid: ArtGrid; corner: Vec3 };

export function turnedBox([x, y, z]: Vec3, [nx, ny, nz]: Vec3, turns: number): { corner: Vec3; size: Vec3 } {
  const quarters = ((turns % 4) + 4) % 4, farX = -(x + nx), farZ = -(z + nz), size: Vec3 = quarters % 2 ? [nz, ny, nx] : [nx, ny, nz];
  return { corner: quarters === 1 ? [z, y, farX] : quarters === 2 ? [farX, y, farZ] : quarters === 3 ? [farZ, y, x] : [x, y, z], size };
}
export const turned = ({ grid, corner }: Block, turns: number): Block => ({ grid: grid.turned(turns), corner: turnedBox(corner, [grid.nx, grid.ny, grid.nz], turns).corner });
/** From the picture of one side to the figure's own space. */
export const intoFigure = (block: Block, facing: Facing): Block => turned(block, -facing);
/** Left and right of the grip exchanged. */
export function flipped({ grid: source, corner: [x, y, z] }: Block): Block {
  const { nx, ny, nz, frontLight } = source, grid = new ArtGrid(nx, ny, nz, frontLight);
  for (let i = 0; i < source.cells.length; i += 1) grid.cells[i] = source.cells[i - (i % nx) + nx - 1 - (i % nx)]!;
  return { grid, corner: [-x - nx, y, z] };
}
/** With a line of its own, so that it stands out from what lies behind, whatever its colour. */
export function lined(source: ArtGrid): ArtGrid {
  const grid = new ArtGrid(source.nx, source.ny, source.nz, source.frontLight);
  source.cells.forEach((cell, i) => { grid.cells[i] = cell && cell | LINED; });
  return grid;
}

/** The cube row that shows as a row of pixels, counted from the lower edge: the cubes 2, 6, 10 ... are lost (ROWS_REPEAT). */
const cubeRow = (pixelRow: number) => pixelRow + Math.floor((pixelRow + 1) / 3);
/** Draws rows of pixels, the top one first, as a plate of cubes that shows exactly them. */
export function plate(rows: readonly string[], colours: Readonly<Record<string, Rgb>>, deep = 1): ArtGrid {
  const high = rows.length, wide = Math.max(...rows.map((row) => row.length)), grid = new ArtGrid(wide, cubeRow(high - 1) + 1, deep, PERSON_FRONT_LIGHT);
  rows.forEach((row, i) => { const y = cubeRow(high - 1 - i), below = cubeRow(high - 2 - i); [...row].forEach((sign, x) => { const colour = colours[sign]; if (colour !== undefined) grid.box(x, i === high - 1 ? 0 : below + 1, 0, 1, i === high - 1 ? 1 : y - below, deep, colour); }); });
  return grid;
}
