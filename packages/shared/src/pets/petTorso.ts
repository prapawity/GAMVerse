import { hexRgb as rgb, toneRgb as tone, type Rgb } from "../voxelArt/artColour.js";
import type { Vec3 } from "../figures/placement.js";
import { BALL, CUSHION, HARD, SOFT, type Clay, type ClayPaint } from "./clay.js";
import type { Back, Coat } from "./petLook.js";

/** From where to where a body reaches, in cubes of the standing pet. */
export type BodyBox = { x: number; low: number; high: number; back: number; front: number };
export const boxOf = ([w, h, l]: Vec3, low: number, middle: number): BodyBox => ({ x: w / 2, low, high: low + h, back: middle - l / 2, front: middle + l / 2 });

/** Below this height share the belly shows. */
const BELLY_LINE = -0.3;

/** The colours of a coat across a body or head. */
export function coatPaint({ main, belly, marks = [], stripes, wool }: Coat): ClayPaint {
  const curl = tone(main, 0.93), light = tone(main, 1.07);
  return (p, q, r, x, y, z) => {
    for (const { at, r: reach, c, one } of marks) {
      const side = one ? (p - at[0]) / reach[0] : (Math.abs(p) - Math.abs(at[0])) / reach[0];
      if (side * side + ((q - at[1]) / reach[1]) ** 2 + ((r - at[2]) / reach[2]) ** 2 < 1) return c;
    }
    if (stripes) {
      const { c, count, share, up, reach = 2 } = stripes, down = 1 - q, along = (((up ? q : r) + 1) / 2) * count + (up ? 0 : q * 0.18);
      if (down <= reach && along - Math.floor(along) < share * (up || reach >= 2 ? 1 : 1.25 - down / reach)) return c;
    }
    if (belly !== undefined && q < BELLY_LINE + (Math.abs(p) > 0.8 ? -0.25 : 0)) return belly;
    if (wool) return ((x >> 1) + (y >> 1) * 2 + (z >> 1)) % 3 === 0 ? curl : ((x >> 1) + (y >> 1) + (z >> 1) * 2) % 5 === 0 ? light : main;
    return main;
  };
}

/** Necks carry the spots of the coat. */
export const neckPaint = ({ main, marks: [spot] = [] }: Coat) => (_t: number, x: number, y: number, z: number): Rgb => (spot && (((x + 40) >> 1) + ((y + 1) >> 1) * 2 + ((z + 40) >> 1)) % 5 < 2 && y % 4 > 0 ? spot.c : main);

export function paintBody(clay: Clay, box: BodyBox, coat: Coat, round = SOFT + 0.4): void {
  const { x, low, high, back, front } = box, paint = coatPaint(coat);
  if (coat.wool) for (const [px, py, pz] of [[0.7, 0.75, 0.1], [0.75, 0.7, -0.4], [0.65, 0.75, -0.8], [0, 1, -0.1], [0, 1, -0.6], [0.95, 0.1, 0.2], [0.95, 0.1, -0.5]] as const) {
    const cy = (low + high) / 2 + (py * (high - low)) / 2, cz = (back + front) / 2 + (pz * (front - back)) / 2;
    clay.pair([px * x - 2.2, cy - 2.2, cz - 2.4], [px * x + 2.2, cy + 2.2, cz + 2.4], SOFT, paint);
  }
  // Seen from behind, the rump is round.
  if (clay.view === "back") clay.dome([-x, low, back], [x, high, front], paint);
  else clay.solid([-x, low, back], [x, high, front], round, paint);
}

export function paintBack(clay: Clay, box: BodyBox, { kind, c, c2 = tone(c, 0.84) }: Back): void {
  const { x, low, high, back, front } = box, length = front - back, mid = (back + front) / 2;
  switch (kind) {
    case "plates": for (let i = 0; i < 4; i += 1) { const z = front - 1 - (i + 0.5) * (length / 4), tall = [3.4, 5.4, 5, 3.2][i]!; for (let v = 0; v < tall + 1; v += 1) clay.solid([-1, high - 1 + v, z - (1 - v / (tall + 2)) * 2.2], [1, high + v, z + (1 - v / (tall + 2)) * 2.2], HARD, v > tall - 1.4 ? c2 : c); } break;
    case "sail": clay.solid([-1, low + 2, back + 0.6], [1, high + 8, front - 0.6], BALL, (_p, q, r, _x, _y, z) => (q < -0.2 ? null : (z & 3) === 0 ? c2 : r * r + q * q > 0.8 ? c2 : c)); break;
    case "shell": clay.solid([-x - 1.4, low + 2, back - 0.8], [x + 1.4, high + 1.6, front + 0.4], SOFT, (_p, q, _r, px, _y, pz) => (q < -0.55 ? c2 : (((px % 4) + 4) % 4 < 2) === (((pz % 4) + 4) % 4 < 2) ? c2 : c)).tubes([[x, low + 3.4, mid + 3, 1.2], [x + 3, low + 3.4, mid + 3, 0.7]], rgb("#fbeecb")).tubes([[x, low + 3.4, mid - 3, 1.2], [x + 3, low + 3.4, mid - 3, 0.7]], rgb("#fbeecb")); break;
    case "quills": clay.solid([-x - 1.6, low + 1.6, back - 1.8], [x + 1.6, high + 2.6, front - 1], SOFT, (p, q, r, px, py, pz) => { const edge = p * p + q * q + r * r > 0.74, spike = ((px * 5 + py * 3 + pz * 7) % 4 + 4) % 4; return edge && spike === 1 ? null : spike === 0 ? c2 : c; }); break;
    case "ridge": for (let i = 0; i < 4; i += 1) { const z = front - 1.4 - i * (length / 4); clay.tube([[0, high - 1, z - 1, 1.3], [0, high + 2, z - 1.8, 0.6]], i & 1 ? c2 : c); } break;
    case "fin": for (let i = 0; i < 9; i += 1) clay.solid([-1, high - 2 + i, mid - 3.4 - i * 0.5], [1, high - 1 + i, mid + 4.4 - i], HARD, i > 6 ? c2 : c); break;
    case "sailfin": clay.solid([-1, high - 4, back], [1, high + 4, front - 3], SOFT, (_p, q) => (q > 0.66 ? c2 : c)); break;
    case "hump": clay.solid([-x + 1, high - 3, mid - 2], [x - 1, high + 1.6, front - 0.4], SOFT, c); break;
    // Spread behind the shoulders, beside the head; from the side one of them stands up over the tail.
    case "batwings": for (let i = 0; i < 10; i += 1) {
      const tall = high + 2.4 + Math.sin(i / 4) * 5, low = high - 5 + i * 0.7 + (i % 3 === 0 ? 0 : 1.4), bone: ClayPaint = (_p, q) => (q > 0.6 || i % 3 === 0 ? c2 : c);
      if (clay.view === "side") clay.solid([-1, low, back + 0.6 - i * 0.8], [1, tall, back + 1.6 - i * 0.8], HARD, bone);
      else clay.pair([3 + i, low, back - 1.4], [4 + i, tall, back - 0.2], HARD, bone);
    } break;
  }
}
