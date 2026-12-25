import { hexRgb as rgb, toneRgb as tone, type Rgb } from "../voxelArt/artColour.js";
import type { Vec3 } from "../figures/placement.js";
import { BALL, CUSHION, HARD, SOFT, type Clay, type ClayPaint } from "./clay.js";
import type { Back, Coat, Tail } from "./petLook.js";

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

export function paintBody(clay: Clay, box: BodyBox, coat: Coat, round = SOFT + 0.4): void {
  const { x, low, high, back, front } = box, paint = coatPaint(coat);
  if (coat.wool) for (const [px, py, pz] of [[0.7, 0.75, 0.1], [0.75, 0.7, -0.4], [0.65, 0.75, -0.8], [0, 1, -0.1], [0, 1, -0.6], [0.95, 0.1, 0.2], [0.95, 0.1, -0.5]] as const) {
    const cy = (low + high) / 2 + (py * (high - low)) / 2, cz = (back + front) / 2 + (pz * (front - back)) / 2;
    clay.pair([px * x - 2.2, cy - 2.2, cz - 2.4], [px * x + 2.2, cy + 2.2, cz + 2.4], SOFT, paint);
  }
  clay.solid([-x, low, back], [x, high, front], round, paint);
}

export function paintBack(clay: Clay, box: BodyBox, { kind, c, c2 = tone(c, 0.84) }: Back): void {
  const { x, low, high, back, front } = box, length = front - back, mid = (back + front) / 2;
  switch (kind) {
    case "plates": for (let i = 0; i < 4; i += 1) { const z = front - 1 - (i + 0.5) * (length / 4), tall = [3.4, 5.4, 5, 3.2][i]!; for (let v = 0; v < tall + 1; v += 1) clay.solid([-1, high - 1 + v, z - (1 - v / (tall + 2)) * 2.2], [1, high + v, z + (1 - v / (tall + 2)) * 2.2], HARD, v > tall - 1.4 ? c2 : c); } break;
    case "sail": clay.solid([-1, low + 2, back + 0.6], [1, high + 8, front - 0.6], BALL, (_p, q, r, _x, _y, z) => (q < -0.2 ? null : (z & 3) === 0 ? c2 : r * r + q * q > 0.8 ? c2 : c)); break;
    case "shell": clay.solid([-x - 1.4, low + 2, back - 0.8], [x + 1.4, high + 1.6, front + 0.4], SOFT, (_p, q, _r, px, _y, pz) => (q < -0.55 ? c2 : (((px % 4) + 4) % 4 < 2) === (((pz % 4) + 4) % 4 < 2) ? c2 : c)).tubes([[x, low + 3.4, mid + 3, 1.2], [x + 3, low + 3.4, mid + 3, 0.7]], rgb("#fbeecb")).tubes([[x, low + 3.4, mid - 3, 1.2], [x + 3, low + 3.4, mid - 3, 0.7]], rgb("#fbeecb")); break;
    case "quills": clay.solid([-x - 1.6, low + 1.6, back - 1.8], [x + 1.6, high + 2.6, front - 1], SOFT, (p, q, r, px, py, pz) => { const edge = p * p + q * q + r * r > 0.74, spike = ((px * 5 + py * 3 + pz * 7) % 4 + 4) % 4; return edge && spike === 1 ? null : spike === 0 ? c2 : c; }); break;
    case "ridge": for (let i = 0; i < 4; i += 1) { const z = front - 1.4 - i * (length / 4); clay.tube([[0, high - 1, z - 1, 1.3], [0, high + 2, z - 1.8, 0.6]], i & 1 ? c2 : c); } break;
    case "scutes": for (let i = 0; i < 4; i += 1) clay.pair([1, high - 1, back + 1 + i * (length / 4)], [3, high + 1, back + 3 + i * (length / 4)], CUSHION, c); break;
    case "fin": for (let i = 0; i < 9; i += 1) clay.solid([-1, high - 2 + i, mid - 3.4 - i * 0.5], [1, high - 1 + i, mid + 4.4 - i], HARD, i > 6 ? c2 : c); break;
    case "sailfin": clay.solid([-1, high - 4, back], [1, high + 4, front - 3], SOFT, (_p, q) => (q > 0.66 ? c2 : c)); break;
    case "hump": clay.solid([-x + 1, high - 3, mid - 2], [x - 1, high + 1.6, front - 0.4], SOFT, c); break;
    case "batwings": for (const side of [-1, 1] as const) for (let i = 0; i < 8; i += 1) { const tall = high + 2.6 - i * 0.2 + (i > 1 && i < 6 ? 1 : 0), a = side < 0 ? -2 - i - 1 : 2 + i; clay.solid([a, tall - 6 + i * 0.4 + (i % 3 === 0 ? -1 : 0), back - 1.4], [a + 1, tall, back - 0.2], HARD, (_p, q) => (q > 0.6 || i % 3 === 0 ? c2 : c)); } break;
  }
}

/** Tails hang on a joint at (0, y, z) and reach backward. */
export function paintTail(clay: Clay, y: number, z: number, { kind, c, c2 = c }: Tail): void {
  // Seen from the front, a tail straight behind the head would look like a horn on it.
  const aside = clay.view === "front" ? 1 : 0;
  const tipped = (from: number) => (t: number): Rgb => (t > from ? c2 : c);
  switch (kind) {
    case "monkey": clay.tube([[0, y - 1, z + 1, 1.1], [aside * 4, y - 1, z - 5, 1.1], [aside * 9, y + 3, z - 8.4, 1.1], [aside * 9.6, y + 6.6, z - 7, 1.1], [aside * 8, y + 6, z - 5, 1]], c); break;
    case "stub": clay.tube([[0, y, z + 1, 1.4], [0, y + 1, z - 1.6, 1]], c); break;
    case "long": clay.tube([[0, y - 1, z + 1, 1.2], [aside * 2, y, z - 3, 1.2], [aside * 6, y + 3, z - 5, 1.1], [aside * 8, y + 7, z - 4, 1]], tipped(0.7)); break;
    case "ringed": clay.tube([[0, y - 1, z + 1, 1.5], [aside * 3, y, z - 4, 2], [aside * 7, y + 3, z - 6.4, 2.2], [aside * 9, y + 6, z - 6, 1.6]], (t) => (Math.floor(t * 6) & 1 ? c2 : c)); break;
    case "bushy": clay.tube([[0, y - 1, z + 1, 1.2], [aside * 3, y, z - 3, 2.4], [aside * 7, y + 3, z - 6.4, 2.8], [aside * 9, y + 6, z - 7.4, 1.2]], tipped(0.68)); break;
    case "tuft": clay.tube([[0, y, z + 1, 0.8], [0, y - 1, z - 2.4, 0.8], [0, y - 4.4, z - 3.4, 0.8]], c).solid([-1.6, y - 7, z - 5], [1.6, y - 3.4, z - 2], BALL + 0.4, c2); break;
    case "curl": clay.tube([[0, y, z + 1, 0.8], [1.4, y + 1.4, z - 1, 0.8], [0, y + 2.6, z - 1.6, 0.8], [-1, y + 1, z - 2.4, 0.7]], c); break;
    case "flat": clay.solid([-3.4, y - 3, z - 9], [3.4, y - 1, z + 1], SOFT, (_p, _q, _r, x, _y, pz) => ((x + pz) & 1 ? c2 : c)); break;
    case "puff": clay.solid([-2.4, y - 2, z - 3], [2.4, y + 2.8, z + 1], BALL + 0.3, c); break;
    case "thick": clay.tube([[0, y - 1, z + 2, 3.4, 3], [aside * 4, y - 2, z - 3, 2.4], [aside * 9, y - 2.4, z - 7, 1.5], [aside * 11, y - 1, z - 10, 0.8]], (_t, _x, py) => (py < y - 3 ? c2 : c)); break;
    case "club": clay.tube([[0, y - 1, z + 2, 2.4], [aside * 6, y - 2, z - 3, 1.6], [aside * 11, y - 2, z - 6, 1.2]], c).solid([aside * 12 - 3, y - 4, z - 10], [aside * 12 + 3, y, z - 5.4], SOFT, c2); break;
    case "spiked": clay.tube([[0, y - 1, z + 2, 3.2, 3], [aside * 5, y - 2, z - 3, 2.2], [aside * 10, y - 3, z - 8, 1]], c); for (const s of [-1, 1]) clay.tube([[aside * 7 + s, y - 2, z - 5, 0.9], [aside * 7 + s * 3.4, y + 1.4, z - 6, 0.6]], c2).tube([[aside * 10 + s * 0.8, y - 3, z - 7.4, 0.9], [aside * 10 + s * 3, y + 0.4, z - 9, 0.6]], c2); break;
    case "arrow": clay.tube([[0, y - 1, z + 1, 1], [aside * 5, y - 1, z - 4, 0.8], [aside * 9, y + 3, z - 6, 0.7]], c); for (let i = 0; i < 4; i += 1) clay.solid([aside * 9 - 2.6 + i * 0.7, y + 3 + i, z - 7], [aside * 9 + 2.6 - i * 0.7, y + 4 + i, z - 5.6], HARD, c2); break;
    case "squirrel": clay.tube([[0, y - 2, z + 1, 1.6], [aside * 3, y, z - 4, 2.8], [aside * 6, y + 6, z - 6, 3.3], [aside * 7, y + 11, z - 4.4, 2.8], [aside * 8, y + 11.6, z - 7.6, 1.8]], (t) => (t > 0.62 ? c2 : c)); break;
    case "feathers": for (const [px, up] of [[0, 1.6], [1.8, 0.6], [-1.8, 0.6]] as const) clay.tube([[px * 0.5, y, z + 1, 1.2], [px, y + up, z - 4.4, 1]], tipped(0.6)); break;
    case "plume": for (const [px, up, far, colour] of [[0, 8, 5, c], [1.6, 7, 6.6, c2], [-1.6, 7, 6.6, c2], [0, 5, 7.4, c]] as const) clay.tube([[px * 0.3, y - 1, z + 1, 1.4], [px, y + up, z - far * 0.6, 1.4], [px * 1.4, y + up - 3, z - far - 1.6, 0.8]], colour); break;
    // Fins of the sea: upright for fish, crescent for sharks, flat for whales and seals.
    case "fish": clay.tube([[0, y, z + 1.6, 1.8, 2.4], [0, y, z - 1, 1.1, 2]], c); for (const s of [-1, 1]) clay.tube([[0, y, z - 1, 1.1, 1.6], [0, y + s * 3.6, z - 5, 1.1, 1.5]], tipped(0.7)); clay.tube([[0, y, z - 1, 0.9], [0, y, z - 4, 0.9, 1.6]], c); break;
    case "shark": clay.tube([[0, y, z + 2, 2.2, 2.4], [0, y, z - 2, 1.2, 1.3]], c).tube([[0, y, z - 2, 1, 1.4], [0, y + 6, z - 6, 0.8]], c).tube([[0, y, z - 2, 1, 1.3], [0, y - 3, z - 4.6, 0.8]], c2); break;
    case "fluke": { const up = aside ? -3 : 1; clay.tube([[0, y, z + 2, 2.6, 2], [0, y + up, z - 2, 1.4, 1.1]], c).tubes([[0.4, y + up, z - 2, 1.4, 1], [4.6, y + up + 0.8, z - 5, 1.5, 0.9]], tipped(0.8)); break; }
    case "sting": clay.tube([[0, y, z + 1, 1.4], [0, y - 1, z - 2.4, 0.6]], c2); break;
    case "eyes": clay.solid([-13, y - 6, z - 2.6], [13, y + 14, z - 0.6], BALL + 0.2, (p, q, _r, x, py) => { const ring = Math.hypot(p, q + 0.55), a = Math.atan2(q + 0.55, p); if (q < -0.5 && Math.abs(p) > 0.5) return null; const spoke = Math.abs(((a * 9) / Math.PI) % 1 - 0.5) < 0.24; return ring > 1.02 && ring < 1.3 && spoke ? rgb("#2b5fd0") : ring > 0.94 && ring < 1.38 && spoke ? rgb("#f2c14e") : (x + py) % 5 === 0 ? c2 : c; }); break;
  }
}
