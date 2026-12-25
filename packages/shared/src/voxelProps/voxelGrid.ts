/**
 * GAMVerse's own voxel props (PROJECT_DOCS.md, In-house voxel art): models are drawn in code on a grid of
 * 1/16 m voxels and merged into a few coloured boxes, which the client renders through its box-model pipeline
 * (instanced in 3D, drawn top-down in 2D). Pure: no three.js.
 *
 * Grid axes: x left to right, y up from the floor, z back (0) to front (nz - 1). A prop's front faces +z.
 */
export const VOXELS_PER_M = 16;

/** Animation channels a voxel can carry; the client's box-model shader animates them. */
export const VOXEL_ANIM = { none: 0, sway: 1, glow: 2, steam: 3, blink: 4, spin: 5 } as const;
export type VoxelAnim = (typeof VOXEL_ANIM)[keyof typeof VOXEL_ANIM];

/** [x, bottom y, z, width, height, depth, #rrggbb, animation] in metres, x/z centred on the model. */
export type VoxelBox = readonly [number, number, number, number, number, number, string, VoxelAnim];

/** A range whose start equals its end is a one-voxel sheet at that coordinate (kept inside the grid), e.g. a screen. */
function sheet(a: number, b: number, size: number): [number, number] {
  if (b !== a) return [a, b];
  const at = Math.min(Math.max(0, a), size - 1);
  return [at, at + 1];
}

/** A colour, null to clear, or a function of the voxel returning either (null leaves that voxel unchanged). */
/** Returned by blob/cylinder paint wrappers to clear a voxel inside the shape. */
const CLEAR = "\u0000clear";

/** Owner decision (2026-12-07): trees and plants stand still. Sway is dropped, so leaves also merge into fewer, bigger boxes. */
const shownAnim = (anim: VoxelAnim): VoxelAnim => (anim === VOXEL_ANIM.sway ? VOXEL_ANIM.none : anim);

type Paint = string | null | ((x: number, y: number, z: number) => string | null);

export class VoxelGrid {
  /** Palette index + 1 per voxel (0 = empty). */
  readonly cells: Uint16Array;
  readonly anims: Uint8Array;
  readonly palette: string[] = [];
  private readonly paletteIndex = new Map<string, number>();

  constructor(readonly nx: number, readonly ny: number, readonly nz: number) {
    this.cells = new Uint16Array(nx * ny * nz);
    this.anims = new Uint8Array(nx * ny * nz);
  }

  private index(x: number, y: number, z: number) { return (z * this.ny + y) * this.nx + x; }
  inside(x: number, y: number, z: number) { return x >= 0 && y >= 0 && z >= 0 && x < this.nx && y < this.ny && z < this.nz; }

  /** Colour at a voxel, or null when empty. */
  get(x: number, y: number, z: number): string | null {
    if (!this.inside(x, y, z)) return null;
    const cell = this.cells[this.index(x, y, z)]!;
    return cell ? this.palette[cell - 1]! : null;
  }

  set(x: number, y: number, z: number, colour: string | null, anim: VoxelAnim = 0): this {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (!this.inside(x, y, z)) return this;
    const i = this.index(x, y, z);
    if (colour === null) { this.cells[i] = 0; this.anims[i] = 0; return this; }
    this.cells[i] = this.cellOf(colour);
    this.anims[i] = shownAnim(anim);
    return this;
  }

  private cellOf(colour: string): number {
    const key = colour.toLowerCase();
    let p = this.paletteIndex.get(key);
    if (p === undefined) { p = this.palette.length; this.palette.push(key); this.paletteIndex.set(key, p); }
    return p + 1;
  }

  /** Fills [x0, x1) × [y0, y1) × [z0, z1). A paint function may return null to leave a voxel as it is. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, paint: Paint, anim: VoxelAnim = 0): this {
    [x0, x1] = sheet(x0, x1, this.nx); [y0, y1] = sheet(y0, y1, this.ny); [z0, z1] = sheet(z0, z1, this.nz);
    const left = Math.max(0, x0), right = Math.min(this.nx, x1);
    for (let z = Math.max(0, z0); z < Math.min(this.nz, z1); z += 1)
      for (let y = Math.max(0, y0); y < Math.min(this.ny, y1); y += 1) {
        if (typeof paint !== "function") { if (right > left) this.fillRow(left, right, y, z, paint, anim); continue; }
        for (let x = left; x < right; x += 1) {
          const colour = paint(x, y, z);
          if (colour === CLEAR) this.set(x, y, z, null);
          else if (colour !== null) this.set(x, y, z, colour, anim);
        }
      }
    return this;
  }

  /** One colour along x, or null to clear. A house has millions of voxels, so its rows are filled as a whole. */
  private fillRow(x0: number, x1: number, y: number, z: number, colour: string | null, anim: VoxelAnim): void {
    const from = this.index(Math.floor(x0), Math.floor(y), Math.floor(z)), to = from + Math.ceil(x1 - x0);
    this.cells.fill(colour === null ? 0 : this.cellOf(colour), from, to);
    this.anims.fill(colour === null ? 0 : shownAnim(anim), from, to);
  }

  clear(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): this { return this.box(x0, y0, z0, x1, y1, z1, null); }

  /** Ellipsoid centred at (cx, cy, cz) with radii (rx, ry, rz), in voxels. */
  blob(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, paint: Paint, anim: VoxelAnim = 0): this {
    return this.box(Math.floor(cx - rx), Math.floor(cy - ry), Math.floor(cz - rz), Math.ceil(cx + rx), Math.ceil(cy + ry), Math.ceil(cz + rz), (x, y, z) => {
      const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 + ((z + 0.5 - cz) / rz) ** 2;
      return d > 1 ? null : paint === null ? CLEAR : typeof paint === "string" ? paint : paint(x, y, z);
    }, anim);
  }

  /** Upright cylinder with its base centre at (cx, y0, cz). */
  cylinder(cx: number, y0: number, cz: number, r: number, height: number, paint: Paint, anim: VoxelAnim = 0): this {
    return this.box(Math.floor(cx - r), y0, Math.floor(cz - r), Math.ceil(cx + r), y0 + height, Math.ceil(cz + r), (x, y, z) =>
      (x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2 > r * r ? null : paint === null ? CLEAR : typeof paint === "string" ? paint : paint(x, y, z), anim);
  }
}

/** Deterministic 0..1 noise for a voxel, for texture-like variation that is the same on every machine. */
export function voxelNoise(x: number, y: number, z: number, seed = 0): number {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 4.1414) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Merges the grid into as few boxes as a greedy pass finds: each box grows along x, then z, then y over voxels of the
 * same colour and animation. Hidden voxels are kept (they make bigger boxes); the result is centred on x/z.
 */
export function voxelBoxes(grid: VoxelGrid): VoxelBox[] {
  const { nx, ny, nz } = grid;
  const used = new Uint8Array(nx * ny * nz);
  const at = (x: number, y: number, z: number) => (z * ny + y) * nx + x;
  const boxes: VoxelBox[] = [];
  const s = 1 / VOXELS_PER_M;
  for (let y = 0; y < ny; y += 1) for (let z = 0; z < nz; z += 1) for (let x = 0; x < nx; x += 1) {
    const i = at(x, y, z);
    const cell = grid.cells[i]!, anim = grid.anims[i]!;
    if (!cell || used[i]) continue;
    const same = (xx: number, yy: number, zz: number) => { const j = at(xx, yy, zz); return !used[j] && grid.cells[j] === cell && grid.anims[j] === anim; };
    let x1 = x + 1;
    while (x1 < nx && same(x1, y, z)) x1 += 1;
    let z1 = z + 1;
    grow: while (z1 < nz) { for (let xx = x; xx < x1; xx += 1) if (!same(xx, y, z1)) break grow; z1 += 1; }
    let y1 = y + 1;
    lift: while (y1 < ny) { for (let zz = z; zz < z1; zz += 1) for (let xx = x; xx < x1; xx += 1) if (!same(xx, y1, zz)) break lift; y1 += 1; }
    for (let yy = y; yy < y1; yy += 1) for (let zz = z; zz < z1; zz += 1) for (let xx = x; xx < x1; xx += 1) used[at(xx, yy, zz)] = 1;
    const w = x1 - x, h = y1 - y, d = z1 - z;
    boxes.push([(x + w / 2 - nx / 2) * s, y * s, (z + d / 2 - nz / 2) * s, w * s, h * s, d * s, grid.palette[cell - 1]!, anim as VoxelAnim]);
  }
  return boxes;
}
