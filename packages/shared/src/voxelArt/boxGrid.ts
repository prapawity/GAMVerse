import { hexRgb } from "./artColour.js";
import { ART_EFFECT, ART_VOXELS_PER_M, artCell, ArtGrid, type ArtEffect } from "./artGrid.js";
import { VOXELS_PER_M, type VoxelGrid } from "../voxelProps/voxelGrid.js";

/** [x, bottom y, z, width, height, depth, #rrggbb, effect] in metres, x and z centred on the model. */
export type ModelBox = readonly [number, number, number, number, number, number, string, number?];

const KNOWN_EFFECTS = new Set<number>(Object.values(ART_EFFECT));

/**
 * Fills a grid from a model made of boxes (vehicles, weapons, characters), so everything on the map is drawn by one
 * pipeline. Parts thinner than a cube keep one cube, later boxes paint over earlier ones. The grid is
 * centred on x = z = 0, so the drawing stays where the box model was.
 */
export function gridFromBoxes(boxes: readonly ModelBox[], frontLight?: number): ArtGrid {
  const n = ART_VOXELS_PER_M;
  let reachX = 0, reachZ = 0, top = 0;
  for (const [x, y, z, w, h, d] of boxes) {
    reachX = Math.max(reachX, Math.abs(x) + w / 2); reachZ = Math.max(reachZ, Math.abs(z) + d / 2); top = Math.max(top, y + h);
  }
  const halfX = Math.max(1, Math.ceil(reachX * n - ROUND_OFF)), halfZ = Math.max(1, Math.ceil(reachZ * n - ROUND_OFF));
  const grid = new ArtGrid(halfX * 2, Math.max(1, Math.ceil(top * n - ROUND_OFF)), halfZ * 2, frontLight);
  for (const [x, y, z, w, h, d, colour, effect = 0] of boxes) {
    const [x0, sx] = span(x - w / 2, w, n), [y0, sy] = span(y, h, n), [z0, sz] = span(z - d / 2, d, n);
    // A sheet at the very edge (a screen, a sign face) is pulled in by one cube instead of being lost.
    grid.box(Math.min(halfX + x0, grid.nx - 1), Math.min(Math.max(0, y0), grid.ny - 1), Math.min(halfZ + z0, grid.nz - 1), sx, sy, sz, hexRgb(colour), (KNOWN_EFFECTS.has(effect) ? effect : 0) as ArtEffect);
  }
  return grid;
}

const CUBES_PER_VOXEL = ART_VOXELS_PER_M / VOXELS_PER_M;

/** Fills a grid from an older 1/16 m prop: each of its voxels becomes 2 × 2 × 2 cubes. */
export function gridFromVoxels({ nx, ny, nz, cells, anims, palette }: VoxelGrid): ArtGrid {
  const n = CUBES_PER_VOXEL, grid = new ArtGrid(nx * n, ny * n, nz * n), out = grid.cells, colours = palette.map(hexRgb), layer = grid.nx * grid.nz;
  // A house has millions of cubes. So one row of them is made and then copied, instead of setting each cube.
  for (let y = 0; y < ny; y += 1) {
    const floor = y * n * layer;
    for (let z = 0; z < nz; z += 1) {
      const from = (z * ny + y) * nx, row = floor + z * n * grid.nx;
      for (let x = 0; x < nx; x += 1) {
        const voxel = cells[from + x]!, anim = anims[from + x]!;
        if (!voxel) continue;
        const cube = artCell(colours[voxel - 1]!, (anim && KNOWN_EFFECTS.has(anim) ? anim : 0) as ArtEffect);
        for (let i = 0; i < n; i += 1) out[row + x * n + i] = cube;
      }
      for (let copy = 1; copy < n; copy += 1) out.copyWithin(row + copy * grid.nx, row, row + grid.nx);
    }
    for (let copy = 1; copy < n; copy += 1) out.copyWithin(floor + copy * layer, floor, floor + layer);
  }
  return grid;
}

/** Absorbs floating-point dust such as 0.30000000000000004 m. */
const ROUND_OFF = 1e-6;
function span(from: number, size: number, n: number): [start: number, count: number] {
  const start = Math.round(from * n), end = Math.round((from + size) * n);
  return [start, Math.max(1, end - start)];
}
