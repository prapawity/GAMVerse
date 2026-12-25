import { mixRgb, toneRgb as tone, hexRgb as rgb, type Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid, ArtPaint } from "../../voxelArt/artGrid.js";
import { domeAt, EQUATOR, insideDome, type HeadPlace } from "./place.js";

// Hair is a rounded cap over the skull that ends in locks. Its places are counted around the head, so that one design fits
// the shallow, the narrow and the round head: 0 above the nose, ±1 the corners of the face, ±3 the corners of the back,
// ±4 the middle of the back; + is the right of the picture. Heights count from the chin (the hairline is near 18, the eyes end at 13).

/** One pointed lock: where it ends around the head, the height of its tip, and where the tip is within it (0..1). */
export type Lock = readonly [to: number, tip: number, lean?: number];
export type HairShape = {
  /** Height of the crown and thickness beside the skull. */
  crown: number; puff: number;
  /** Point from which the hair grows, -1..1 across and from back to front: the parting starts there. */
  whorl?: readonly [number, number];
  /** Locks from -1 to 1 over the forehead, and from 1 to 4 around the ears to the back: the same on both sides. */
  fringe: readonly Lock[]; around: readonly Lock[]; aroundLeft?: readonly Lock[];
  /** How deep the gaps between the tips are. */
  notch?: number;
  /** Every lock swells by this many cubes. */
  swell?: number;
  /** Cubes by which hair leaves (+) or nears (-) the head per 10 cubes of length. */
  hang?: number; waves?: number;
  /** Height above which the head is bald. */
  bare?: number;
  more?: (hair: HairTools) => void;
};
type Point = readonly [x: number, y: number, z: number];
/** Pieces beside the cap. x and z count from the middle of the head, ±1 is the skin of the skull; y is the height above the chin. */
export type HairTools = {
  ball: (at: Point, radius: number, height?: number) => void;
  /** A tapering strand through some points. */
  strand: (points: readonly Point[], from: number, to: number) => void;
  /** A ribbon around a tail. */
  tie: (at: Point, radius: number) => void;
};

const { abs, max, min, sign, sqrt } = Math;
const STEPS = 32, AROUND = 4;
/** Below the chin the hair is a curtain this thick, as a share of the head. Lower than the neck line it lies in shade. */
const CURTAIN = 0.68, NECK_SHADE = 4;
/** Depth of the cheek with the eye on the head for the view from the side. */
const CHEEK = 7;
/** Below this height hair stays close to the forehead. */
const FRINGE_CLOSE = 18;
const LINE_PX = 1, CROWN_FROM = 16, GLOW_AT = 0.12, GLOW_HALF = 0.13, GLOW_STEP = 0.14, GLOW_REACH = 0.66, DARK_HAIR = 0x130;
/** From behind and from the side a light band lies around the head at this height. */
const BAND_AT = 15.5, BAND_HALF = 1.1, BAND_STEP = 1.6, BAND_FROM = 0.55;
/** Waving hair swings to both sides on its way down: cubes of height per swing, and steps to the side. */
const SWING = 0.52, SWAY_STEPS = 8, SWELL = 0.35;
const COOL_SHINE = rgb("#8d7bd6"), WARM_SHINE = rgb("#ffeebc");
const BASE = 0, LINE = 1, LIT = 2;

function hairTones(hair: Rgb) {
  const dark = (hair >> 16) + ((hair >> 8) & 255) + (hair & 255) < DARK_HAIR, shine = dark ? COOL_SHINE : WARM_SHINE;
  return {
    base: hair, line: tone(hair, dark ? 0.6 : 0.74), lit: mixRgb(hair, shine, dark ? 0.12 : 0.2), glow: mixRgb(hair, shine, dark ? 0.32 : 0.42), low: tone(hair, 0.91),
    part: tone(hair, dark ? 0.76 : 0.88), deep: tone(hair, 0.7),
  };
}

/** For every step around the head: how low the hair reaches, how the lock is shaded there, and how far it swells. */
function hairline({ fringe, around, aroundLeft = around, notch = 3, swell = 0 }: HairShape, at: HeadPlace) {
  const n = AROUND * 2 * STEPS + 1, low = new Float32Array(n), shade = new Uint8Array(n), out = new Float32Array(n);
  const fill = (locks: readonly Lock[], from: number, mirrored: boolean) => {
    let start = from;
    for (const [to, tip, lean = 0.5] of locks) {
      for (let i = Math.round((start + AROUND) * STEPS); i <= Math.round((to + AROUND) * STEPS); i += 1) {
        const q = i / STEPS - AROUND, s = min(1, max(0, (q - start) / (to - start))), t = s < lean ? (lean - s) / lean : (s - lean) / (1 - lean || 1), k = mirrored ? n - 1 - i : i;
        // Seen from its own side of the head, the dark edge of a lock is at the right and the light at the left.
        const onSide = q > 1 && q < 3, right = onSide !== (mirrored && !onSide) ? 0 : 1, across = right ? s : 1 - s, width = (to - start) * (onSide ? at.depth : at.width) / 2;
        low[k] = tip + notch * t ** 1.5; out[k] = swell * sqrt(max(0, 1 - (2 * s - 1) ** 2));
        shade[k] = (1 - across) * width < LINE_PX ? LINE : across < 0.5 && width > 3 ? LIT : BASE;
      }
      start = to;
    }
  };
  fill(fringe, -1, false); fill(around, 1, false); fill(aroundLeft, 1, true);
  return { low, shade, out };
}

export function paintHair(grid: ArtGrid, shape: HairShape, colour: Rgb, tie: Rgb, at: HeadPlace): void {
  const { crown, puff, whorl: [wx, wz] = [0, -0.35], hang = 0, waves = 0, bare = crown } = shape, { low, shade, out } = hairline(shape, at), tones = hairTones(colour);
  const { bottom, middle, centre } = at, halfW = at.width / 2 + puff, halfD = at.depth / 2 + puff, room = 1 + (shape.swell ?? 0) + max(0, hang) + waves,
    most = 1 + (room + max(0, hang)) / halfW;
  const x0 = Math.floor(middle - halfW - room), x1 = middle * 2 - x0, z0 = Math.floor(centre - halfD - room), z1 = at.back * 2 + at.depth - z0,
    y0 = bottom + Math.floor(min(...low)), y1 = bottom + crown;
  for (let y = max(0, y0); y < y1; y += 1) {
    const h = y - bottom + 0.5, [domeX, domeZ] = domeAt(at, h, crown), hidden = insideDome(at, h, crown), swing = Math.sin(h * SWING) * waves,
      sway = h < CROWN_FROM ? Math.round(swing * SWAY_STEPS) : 0;
    for (let z = z0; z < z1; z += 1) for (let x = x0; x < x1; x += 1) {
      const nx = (x + 0.5 - middle) / halfW, nz = (z + 0.5 - centre) / halfD, ax = abs(nx), az = abs(nz);
      if (h > 0 && hidden(ax, az, z)) continue;
      const bx = ax / domeX, bz = az / domeZ, rho = Math.cbrt(bx * bx * bx + bz * bz * bz);
      if (rho > most) continue;
      // Near the crown the locks turn toward the point from which they grow.
      const ring = max(ax, az), pull = max(0, 1 - ring), px = nx - wx * pull, pz = nz - wz * pull, qx = abs(px), qz = abs(pz);
      const q = qx <= qz ? (pz >= 0 ? px / (qz || 1) : sign(px || 1) * (4 - qx / qz)) : sign(px) * (2 - pz / qx), i = Math.round((q + AROUND) * STEPS);
      // The view comes from above: a fringe more than one cube ahead of the face would hide the eyes.
      if (h < low[i]! || h > bare || (z > at.front + 1 && h < FRINGE_CLOSE)) continue;
      const reach = 1 + (out[i]! + (h < EQUATOR ? (hang * (EQUATOR - h)) / 10 + swing * SWELL : 0)) / halfW, skull = h < 22 && grid.at(x, y, z) !== 0;
      if (rho > reach ? !skull : h < 0 && rho < CURTAIN) continue;
      const kind = shade[min(shade.length - 1, max(0, i + sway))]!, step = (i >> 3) & 1;
      const band = kind !== LINE && abs(h - BAND_AT - step * BAND_STEP) < BAND_HALF && (at.side ? ax > BAND_FROM && abs(pz) < GLOW_REACH : pz < -BAND_FROM && ax < GLOW_REACH);
      const onTop = h > CROWN_FROM, sheen = onTop && kind !== LINE && abs((at.side ? nx : nz) - GLOW_AT - step * GLOW_STEP) < GLOW_HALF && (at.side ? az : ax) < GLOW_REACH;
      grid.set(x, y, z, h < 1 && rho < reach - 0.2 ? tones.deep : band || sheen ? tones.glow
        : kind === LINE && ring > 0.3 ? (onTop && ring < 0.8 ? tones.part : tones.line) : h < NECK_SHADE ? tones.low : kind === LIT ? tones.lit : tones.base);
    }
  }
  shape.more?.(hairTools(grid, tones, tie, at));
}

function hairTools(grid: ArtGrid, tones: ReturnType<typeof hairTones>, ribbon: Rgb, at: HeadPlace): HairTools {
  const place = ([x, y, z]: Point) => [at.middle + x * at.width / 2, at.bottom + y, at.centre + z * at.depth / 2] as const;
  /** Lit from above, dark below, and never over the face. */
  const shaded = (cx: number, cy: number, r: number, h: number): ArtPaint => (x, y, z) => {
    if (y < at.bottom + 16 && (at.side ? z > at.front - CHEEK : z >= at.front - 1 && x > at.left && x < at.right - 1)) return null;
    const up = (y + 0.5 - cy) / h, over = (x + 0.5 - cx) / r;
    return up - over * 0.3 > 0.5 ? tones.lit : up + over * -0.2 < -0.45 ? tones.line : tones.base;
  };
  const ball: HairTools["ball"] = (point, r, h = r) => { const [x, y, z] = place(point); grid.ball(x, y, z, r, h, r, shaded(x, y, r, h)); };
  return {
    ball,
    strand(points, from, to) {
      const spots = points.map(place), long = spots.slice(1).map((b, i) => Math.hypot(...b.map((v, k) => v - spots[i]![k]!))), whole = long.reduce((a, b) => a + b, 0);
      let gone = 0;
      long.forEach((part, i) => {
        const [ax, ay, az] = spots[i]!, [bx, by, bz] = spots[i + 1]!, n = Math.ceil(part);
        for (let k = 0; k <= n; k += 1) {
          const t = k / n, r = from + (to - from) * ((gone + part * t) / whole), x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t;
          grid.ball(x, y, z, r, r, r, (px, py, pz) => {
            const overFace = pz >= at.front - 1 && py < at.bottom + 16 && px > at.left && px < at.right - 1, off = px + 0.5 - x;
            return overFace ? null : off > r * 0.45 ? tones.line : off < r * -0.1 ? tones.lit : tones.base;
          });
        }
        gone += part;
      });
    },
    tie(point, r) { const [x, y, z] = place(point); grid.ball(x, y, z, r, 1.6, r, ribbon); },
  };
}
