import type { Rgb } from "./artColour.js";

/**
 * The block of small cubes every model is sculpted from. One cube is 1/32 m, which is also one art pixel in the 2D view,
 * so one model gives the 2D sprite (spriteBake.ts) and the 3D mesh (gridMesh.ts) at the same level of detail.
 *
 * Axes: x to the right, y up from the floor, z toward the viewer. A model's front faces +z.
 */
export const ART_VOXELS_PER_M = 32;

/** What a cube does in the running game. Values match VOXEL_ANIM, so older models keep their moving parts. */
export const ART_EFFECT = { none: 0, glow: 2, steam: 3, blink: 4, spin: 5 } as const;
export type ArtEffect = (typeof ART_EFFECT)[keyof typeof ART_EFFECT];

const SOLID = 1 << 24;
const EFFECT_SHIFT = 25;
/** Set on the cubes of a part that keeps a line of its own around it in a sprite: what somebody holds in front of their clothes. */
export const LINED = 1 << 28;

/** A colour, null to cut a hole, or a function of the cube's place. The function's null leaves that cube as it is. */
export type ArtPaint = Rgb | null | ((x: number, y: number, z: number, u: number, v: number, w: number) => Rgb | null);

export const artCell = (colour: Rgb, effect: ArtEffect = 0): number => (colour & 0xffffff) | SOLID | (effect << EFFECT_SHIFT);
export const cellColour = (cell: number): Rgb => cell & 0xffffff;
export const cellEffect = (cell: number): ArtEffect => ((cell >>> EFFECT_SHIFT) & 7) as ArtEffect;

/** Light on the side that faces the viewer, 0..1. People get more, so that their faces read well. */
export const FURNITURE_FRONT_LIGHT = 0.76;
export const PERSON_FRONT_LIGHT = 0.97;

export class ArtGrid {
  /** One number per cube, 0 when empty: colour, a "solid" bit and the effect. Read with cellColour/cellEffect. */
  readonly cells: Uint32Array;

  constructor(readonly nx: number, readonly ny: number, readonly nz: number, public frontLight = FURNITURE_FRONT_LIGHT) {
    if (!(nx > 0 && ny > 0 && nz > 0)) throw new Error(`An art grid needs a size, got ${nx} × ${ny} × ${nz}`);
    this.cells = new Uint32Array(nx * ny * nz);
  }

  /** The cube at a place, 0 when empty or outside. */
  at(x: number, y: number, z: number): number {
    return x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz ? 0 : this.cells[(y * this.nz + z) * this.nx + x]!;
  }

  set(x: number, y: number, z: number, colour: Rgb | null, effect: ArtEffect = 0): this {
    const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
    if (xi < 0 || yi < 0 || zi < 0 || xi >= this.nx || yi >= this.ny || zi >= this.nz) return this;
    this.cells[(yi * this.nz + zi) * this.nx + xi] = colour === null ? 0 : artCell(colour, effect);
    return this;
  }

  /** Paints the cubes of a w × h × d block for which `inside` holds. (u, v, t) count from the block's corner. */
  shape(x: number, y: number, z: number, w: number, h: number, d: number, inside: ((u: number, v: number, t: number) => boolean) | null, paint: ArtPaint, effect: ArtEffect = 0): this {
    for (let v = 0; v < h; v += 1) for (let t = 0; t < d; t += 1) for (let u = 0; u < w; u += 1) {
      if (inside && !inside(u, v, t)) continue;
      if (typeof paint !== "function") { this.set(x + u, y + v, z + t, paint, effect); continue; }
      const colour = paint(x + u, y + v, z + t, u, v, t);
      if (colour !== null) this.set(x + u, y + v, z + t, colour, effect);
    }
    return this;
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, paint: ArtPaint, effect: ArtEffect = 0): this {
    return this.shape(x, y, z, w, h, d, null, paint, effect);
  }

  /** Box with every edge rounded by `r` cubes: cushions, heads, soft things. */
  softBox(x: number, y: number, z: number, w: number, h: number, d: number, r: number, paint: ArtPaint, effect: ArtEffect = 0): this {
    return this.shape(x, y, z, w, h, d, (u, v, t) => cornerDistance(u, w, r) ** 2 + cornerDistance(v, h, r) ** 2 + cornerDistance(t, d, r) ** 2 <= (r + ROUNDING) ** 2, paint, effect);
  }

  /** Box with only its upright corners rounded: table tops, rugs, plinths. */
  roundTop(x: number, y: number, z: number, w: number, h: number, d: number, r: number, paint: ArtPaint, effect: ArtEffect = 0): this {
    return this.shape(x, y, z, w, h, d, (u, _v, t) => cornerDistance(u, w, r) ** 2 + cornerDistance(t, d, r) ** 2 <= (r + ROUNDING) ** 2, paint, effect);
  }

  ball(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, paint: ArtPaint, effect: ArtEffect = 0): this {
    const x = Math.floor(cx - rx), y = Math.floor(cy - ry), z = Math.floor(cz - rz);
    return this.shape(x, y, z, Math.ceil(rx * 2) + 1, Math.ceil(ry * 2) + 1, Math.ceil(rz * 2) + 1, (u, v, t) =>
      ((x + u + 0.5 - cx) / rx) ** 2 + ((y + v + 0.5 - cy) / ry) ** 2 + ((z + t + 0.5 - cz) / rz) ** 2 <= 1, paint, effect);
  }

  /** Upright cylinder standing on `y`; give `topRadius` for a cone, a pot or a lampshade. */
  cylinder(cx: number, y: number, cz: number, radius: number, h: number, paint: ArtPaint, effect: ArtEffect = 0, topRadius = radius): this {
    const reach = Math.max(radius, topRadius), x = Math.floor(cx - reach), z = Math.floor(cz - reach), n = Math.ceil(reach * 2) + 1;
    return this.shape(x, y, z, n, h, n, (u, v, t) => {
      const r = radius + (topRadius - radius) * (h > 1 ? v / (h - 1) : 0);
      return (x + u + 0.5 - cx) ** 2 + (z + t + 0.5 - cz) ** 2 <= r * r;
    }, paint, effect);
  }

  /** Straight bar of `thick` cubes between two points: legs, frames, cables. */
  bar(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, thick: number, paint: ArtPaint, effect: ArtEffect = 0): this {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) * 2));
    for (let i = 0; i <= steps; i += 1) {
      const q = i / steps;
      this.box(Math.round(x0 + (x1 - x0) * q - thick / 2), Math.round(y0 + (y1 - y0) * q), Math.round(z0 + (z1 - z0) * q - thick / 2), thick, thick, thick, paint, effect);
    }
    return this;
  }

  /** Puts another model into this one, its corner at (x, y, z). Its empty cubes leave this model as it is. */
  add(part: ArtGrid, x: number, y: number, z: number): this {
    const from = Math.max(0, -x), to = Math.min(part.nx, this.nx - x);
    for (let j = Math.max(0, -y); j < part.ny && y + j < this.ny; j += 1) for (let k = Math.max(0, -z); k < part.nz && z + k < this.nz; k += 1) {
      const source = (j * part.nz + k) * part.nx, target = ((y + j) * this.nz + z + k) * this.nx + x;
      for (let i = from; i < to; i += 1) { const cell = part.cells[source + i]!; if (cell) this.cells[target + i] = cell; }
    }
    return this;
  }

  /** A copy turned by quarter turns, the same way as a prop's `rotation` (one turn sends the front from +z to +x). */
  turned(quarters: number): ArtGrid {
    const q = ((quarters % 4) + 4) % 4;
    if (q === 0) return this;
    const { nx, ny, nz } = this, swap = q % 2 === 1;
    const out = new ArtGrid(swap ? nz : nx, ny, swap ? nx : nz, this.frontLight), from = this.cells, to = out.cells;
    // How far one step along x and along z goes in the turned grid, and where the first cube of a layer lands.
    const [alongX, alongZ, first] = q === 1 ? [-nz, 1, (nx - 1) * nz] : q === 2 ? [-1, -nx, nx * nz - 1] : [nz, -1, nz - 1];
    for (let y = 0, i = 0; y < ny; y += 1) for (let z = 0; z < nz; z += 1)
      for (let x = 0, at = y * nx * nz + first + z * alongZ; x < nx; x += 1, i += 1, at += alongX) to[at] = from[i]!;
    return out;
  }

  /** The cubes for which `keep` holds, in a grid of the same size; null when none do. */
  filtered(keep: (cell: number) => boolean): ArtGrid | null {
    const out = new ArtGrid(this.nx, this.ny, this.nz, this.frontLight);
    let any = false;
    this.cells.forEach((cell, i) => { if (cell && keep(cell)) { out.cells[i] = cell; any = true; } });
    return any ? out : null;
  }
}

/** Makes small radii look round instead of pointed. */
const ROUNDING = 0.15;
/** How far cube `i` of `n` lies inside the rounded end, 0 in the straight middle. */
const cornerDistance = (i: number, n: number, r: number) => Math.max(0, r - 0.5 - i, i - (n - r - 0.5));
