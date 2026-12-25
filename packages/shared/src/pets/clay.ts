import { ArtGrid, PERSON_FRONT_LIGHT } from "../voxelArt/artGrid.js";
import type { Rgb } from "../voxelArt/artColour.js";
import type { FigurePart } from "../figures/figure.js";
import type { Vec3 } from "../figures/placement.js";
import type { PetJoint } from "./petPose.js";

/**
 * How a pet is modelled for a picture. In 3D it is round. The sprites use one squeezed along the line of sight, because
 * the map is seen from above and a small animal must show its face and flank, not its back. "back" is what is seen of a
 * pet that walks away: its rump before its head.
 */
export type PetView = "round" | "front" | "back" | "side";
const SQUEEZE: Record<PetView, readonly [x: number, z: number]> = { round: [1, 1], front: [1, 0.54], back: [1, 0.54], side: [0.42, 1] };

/** Colour, or a function of the place: (p, q, r) run from -1 to 1 across the shape. Its null leaves the cube as it was. */
export type ClayPaint = Rgb | ((p: number, q: number, r: number, x: number, y: number, z: number) => Rgb | null);
/** Exponent of the rounding: 2 is a ball, 4 a soft box, Infinity a hard box. */
export const BALL = 2, SOFT = 2.8, CUSHION = 4, HARD = Infinity;
/** A place on a tube and its radius there: sideways, and upward when that differs. */
export type TubePoint = readonly [x: number, y: number, z: number, r: number, ry?: number];

const ROOM = { x: 25, below: 8, above: 42, z: 27 } as const, NX = ROOM.x * 2, NY = ROOM.below + ROOM.above, NZ = ROOM.z * 2;
/** Exponents along the line of sight in the sprite views; balls such as slimes stay domes. */
const SEEN_FLAT = 7, DOME_FLAT = 3;
/** Heads: where they are widest (-1 chin, 1 crown), the exponents of the dome above and the chin below, and those of the plan. */
const CHEEKS = -0.3, DOME = 2.2, CHIN = 2.8, PLAN_ROUND = 2.8, PLAN_FLAT = 4.4;
/** Rounds away from the middle on both sides alike, so that pets stay symmetric. */
const even = (v: number) => Math.sign(v) * Math.round(Math.abs(v));

/**
 * One part of a pet while it is being shaped. Everything is given in cubes of the standing pet: x from its middle, y
 * from the floor, z from its middle toward its front.
 */
export class Clay {
  private readonly cells = new Uint32Array(NX * NY * NZ);
  private readonly low = [NX, NY, NZ];
  private readonly high = [-1, -1, -1];
  private readonly kx: number;
  private readonly kz: number;

  constructor(readonly view: PetView) { [this.kx, this.kz] = SQUEEZE[view]; }

  private index(x: number, y: number, z: number): number {
    const xi = x + ROOM.x, yi = y + ROOM.below, zi = z + ROOM.z;
    return xi < 0 || yi < 0 || zi < 0 || xi >= NX || yi >= NY || zi >= NZ ? -1 : (yi * NZ + zi) * NX + xi;
  }
  /** Colour of a cube, or null when it is empty. */
  at(x: number, y: number, z: number): Rgb | null {
    const i = this.index(x, y, z), cell = i < 0 ? 0 : this.cells[i]!;
    return cell ? cell & 0xffffff : null;
  }
  put(x: number, y: number, z: number, colour: Rgb): this {
    const i = this.index(x, y, z);
    if (i < 0) return this;
    this.cells[i] = SOLID | (colour & 0xffffff);
    [x + ROOM.x, y + ROOM.below, z + ROOM.z].forEach((v, k) => { this.low[k] = Math.min(this.low[k]!, v); this.high[k] = Math.max(this.high[k]!, v); });
    return this;
  }

  /** A rounded block between two corners. */
  solid(from: Vec3, to: Vec3, round: number, paint: ClayPaint, onlyFilled = false): this {
    // Along the line of sight a squeezed shape is nearly straight: a round outline with a flat face to paint on.
    const flat = Math.max(round, round < BALL + 0.7 ? DOME_FLAT : SEEN_FLAT), across = this.kx < 1 ? flat : round, along = this.kz < 1 ? flat : round;
    return this.fill(from, to, round === HARD ? null : (q) => { const left = 1 - Math.abs(q) ** round; return (p, r) => Math.abs(p) ** across + Math.abs(r) ** along <= left; }, paint, onlyFilled);
  }
  /** A head or a rump: widest at its cheeks, a dome above them and a soft chin below, like the heads of the people. */
  dome(from: Vec3, to: Vec3, paint: ClayPaint, high = DOME): this {
    const plan = this.view === "round" ? PLAN_ROUND : PLAN_FLAT;
    return this.fill(from, to, (q) => {
      const above = q > CHEEKS, t = above ? (q - CHEEKS) / (1 - CHEEKS) : (CHEEKS - q) / (1 + CHEEKS), round = above ? high : CHIN, reach = (power: number) => (1 - t ** power) ** (1 / power);
      const wide = reach(this.kx < 1 ? SEEN_FLAT : round), deep = reach(this.kz < 1 ? SEEN_FLAT : round);
      return (p, r) => Math.abs(p / wide) ** plan + Math.abs(r / deep) ** plan <= 1;
    }, paint, false);
  }
  /** Paints the cubes of a block that lie inside: `layer` gives the outline for a height. */
  private fill(from: Vec3, to: Vec3, layer: ((q: number) => (p: number, r: number) => boolean) | null, paint: ClayPaint, onlyFilled: boolean): this {
    const [x0, x1] = this.span(from[0] * this.kx, to[0] * this.kx), [y0, y1] = this.span(from[1], to[1]), [z0, z1] = this.span(from[2] * this.kz, to[2] * this.kz), w = x1 - x0, h = y1 - y0, d = z1 - z0;
    for (let y = y0; y < y1; y += 1) {
      const q = ((y - y0 + 0.5) * 2) / h - 1, inside = layer?.(q);
      for (let z = z0; z < z1; z += 1) for (let x = x0; x < x1; x += 1) {
        const p = ((x - x0 + 0.5) * 2) / w - 1, r = ((z - z0 + 0.5) * 2) / d - 1;
        if ((inside && !inside(p, r)) || (onlyFilled && this.at(x, y, z) === null)) continue;
        const colour = typeof paint === "function" ? paint(p, q, r, x, y, z) : paint;
        if (colour !== null) this.put(x, y, z, colour);
      }
    }
    return this;
  }
  /** The same on both sides. */
  pair(from: Vec3, to: Vec3, round: number, paint: ClayPaint, onlyFilled = false): this {
    return this.solid(from, to, round, paint, onlyFilled).solid([-to[0], from[1], from[2]], [-from[0], to[1], to[2]], round, typeof paint === "function" ? (p, q, r, x, y, z) => paint(-p, q, r, x, y, z) : paint, onlyFilled);
  }
  /** Colours what is already there. */
  tint(from: Vec3, to: Vec3, round: number, paint: ClayPaint): this { return this.solid(from, to, round, paint, true); }
  tintPair(from: Vec3, to: Vec3, round: number, paint: ClayPaint): this { return this.pair(from, to, round, paint, true); }

  /** A tube through the points: tails, necks, horns, tentacles. The paint gets the way along it, 0..1. */
  tube(points: readonly TubePoint[], paint: Rgb | ((t: number, x: number, y: number, z: number) => Rgb | null)): this {
    for (let n = 1; n < points.length; n += 1) {
      const a = points[n - 1]!, b = points[n]!, steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 1.6));
      for (let i = n === 1 ? 0 : 1; i <= steps; i += 1) {
        const t = i / steps, mix = (k: 0 | 1 | 2 | 3) => a[k] + (b[k] - a[k]) * t, r = mix(3), ry = (a[4] ?? a[3]) + ((b[4] ?? b[3]) - (a[4] ?? a[3])) * t;
        this.pearl(mix(0) * this.kx, mix(1), mix(2) * this.kz, r, ry, typeof paint === "function" ? (x, y, z) => paint((n - 1 + t) / (points.length - 1), x, y, z) : () => paint);
      }
    }
    return this;
  }
  tubes(points: readonly TubePoint[], paint: Parameters<Clay["tube"]>[1]): this {
    return this.tube(points, paint).tube(points.map(([x, ...rest]) => [-x, ...rest] as TubePoint), paint);
  }
  private pearl(cx: number, cy: number, cz: number, r: number, ry: number, colourAt: (x: number, y: number, z: number) => Rgb | null): void {
    const paint = (x: number, y: number, z: number) => { const colour = colourAt(x, y, z); if (colour !== null) this.put(x, y, z, colour); };
    // Even the thinnest whisker is one cube thick.
    paint(cx < 0 ? -Math.floor(-cx) - 1 : Math.floor(cx), Math.floor(cy), Math.floor(cz));
    for (let y = Math.floor(cy - ry); y <= cy + ry; y += 1) for (let z = Math.floor(cz - r); z <= cz + r; z += 1) for (let x = Math.floor(cx - r); x <= cx + r; x += 1) {
      if (((x + 0.5 - cx) / r) ** 2 + ((y + 0.5 - cy) / ry) ** 2 + ((z + 0.5 - cz) / r) ** 2 <= 1) paint(x, y, z);
    }
  }

  /** The foremost cube of a column, seen from the front; null beside the shape. */
  frontOf(x: number, y: number): number | null {
    for (let z = this.high[2]! - ROOM.z; z >= this.low[2]! - ROOM.z; z -= 1) if (this.at(x, y, z) !== null) return z;
    return null;
  }
  /** The outermost cube seen from one side (-1 left, 1 right). */
  sideOf(side: -1 | 1, y: number, z: number): number | null {
    const from = side > 0 ? this.high[0]! - ROOM.x : this.low[0]! - ROOM.x, to = side > 0 ? this.low[0]! - ROOM.x : this.high[0]! - ROOM.x;
    for (let x = from; side > 0 ? x >= to : x <= to; x -= side) if (this.at(x, y, z) !== null) return x;
    return null;
  }
  /** Where a depth given for the round pet lies in this view. */
  deep = (z: number) => even(z * this.kz);
  wide = (x: number) => even(x * this.kx);

  private span(a: number, b: number): [number, number] { const from = even(a), to = even(b); return to > from ? [from, to] : [from, from + 1]; }

  get empty(): boolean { return this.high[0]! < 0; }
  /** The finished part, without the air around it. */
  part(joint: PetJoint, only?: string): FigurePart<PetJoint> {
    const [x0, y0, z0] = this.low as [number, number, number], [x1, y1, z1] = this.high as [number, number, number], grid = new ArtGrid(x1 - x0 + 1, y1 - y0 + 1, z1 - z0 + 1, PERSON_FRONT_LIGHT);
    for (let y = y0, i = 0; y <= y1; y += 1) for (let z = z0; z <= z1; z += 1) for (let x = x0; x <= x1; x += 1, i += 1) grid.cells[i] = this.cells[(y * NZ + z) * NX + x]!;
    return { joint, ...(only && { only }), grid, corner: [x0 - ROOM.x, y0 - ROOM.below, z0 - ROOM.z] };
  }
}
const SOLID = 1 << 24;
