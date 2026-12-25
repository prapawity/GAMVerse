import { hexRgb as rgb, toneRgb as tone, type Rgb } from "../voxelArt/artColour.js";
import { BALL, CUSHION, HARD, SOFT, type Clay, type ClayPaint, type TubePoint } from "./clay.js";
import type { HeadBox } from "./petFace.js";
import type { Ears, Horns } from "./petLook.js";

const PINK = rgb("#ff9fb0"), IVORY = rgb("#fbeecb");
/** Distance of a root from the far edge of a head. */
const FAR = 2.6;
/** From the side a pair stands one before the other: this share of the way it is apart, seen from the front. */
const APART = 0.56;

/** Depth at which things stand on a head: at its far edge in a picture, or the head would hide them. */
export const rootZ = ({ view }: Clay, { back, front }: HeadBox): number => (view === "front" ? back + FAR : view === "back" ? front - FAR : (back + front) / 2 + 0.5);

/** Two tubes on top of a head: horns, tufts, feelers. The points are those of the right one, their depth counted from `rootZ`. */
export function topPair(head: Clay, box: HeadBox, points: readonly TubePoint[], paint: Parameters<Clay["tube"]>[1]): void {
  const root = rootZ(head, box);
  if (head.view !== "side") { head.tubes(points.map(([x, y, z, ...r]) => [x, y, root + z, ...r] as TubePoint), paint); return; }
  for (const side of [-1, 1]) head.tube(points.map(([x, y, z, ...r]) => [0, y, root + z + side * x * APART, ...r] as TubePoint), paint);
}

/** Ears made of layers, from `low` upward: for each its inner and outer edge. */
function leafPair(head: Clay, box: HeadBox, low: number, rows: number, edges: (i: number) => readonly [from: number, to: number], paint: (i: number, p: number, seen: boolean) => Rgb): void {
  const root = rootZ(head, box), side = head.view === "side", thick = side ? 2.4 : head.view === "round" ? 1.5 : 1.8;
  for (let i = 0; i < rows; i += 1) {
    const [from, to] = edges(i), y = low + i, colour: ClayPaint = (p, _q, r) => paint(i, side ? r : p, side || (head.view !== "back" && r > 0));
    if (!side) { head.pair([from, y, root - thick], [to, y + 1, root + thick], HARD, colour); continue; }
    const middle = ((from + to) / 2) * APART, half = (to - from) / 2;
    for (const s of [-1, 1]) head.solid([-thick, y, root + s * middle - half], [thick, y + 1, root + s * middle + half], HARD, colour);
  }
}

/** Layers of an ear that lie inside the head, so that it grows out of the dome. */
const ROOTED = 4;
export function paintEars(head: Clay, box: HeadBox, { kind, c, inner = PINK, tip = c, size: s = 5 }: Ears): void {
  const { x: hw, top } = box, mid = rootZ(head, box), side = head.view === "side", behind = head.view === "back";
  switch (kind) {
    // Triangles at the shoulders of the dome. The outer edge is steep, the inner one slanted; those of pigs lean outward and hang over.
    case "point": case "fold": {
      const rows = s + ROOTED, lean = kind === "fold" ? 0.6 : 0.1, wide = s * 0.62 + (kind === "fold" ? 3.4 : 2.2);
      leafPair(head, box, top - ROOTED, rows, (i) => { const up = i / rows, right = hw - 1.2 + (i - ROOTED) * lean; return [right - Math.max(1.4, wide * (1 - up ** 1.7)), right]; },
        (i, p, seen) => (i >= rows - (kind === "fold" ? 1 : 2) ? (kind === "fold" ? inner : tip) : seen && i >= ROOTED - 1 && Math.abs(p) < 0.5 ? inner : c));
      break;
    }
    case "round": {
      const r = s * 0.54, x = hw - 2.6 + (s - 5) * 0.5, y = top - 0.4 - (s - 5) * 0.35, ring = (u: number, v: number, seen: boolean) => (seen && u * u + v * v < 0.34 ? inner : c);
      if (!side) head.pair([x - r, y - r, mid - 1.8], [x + r, y + r, mid + 1.8], BALL + 0.6, (p, q, z) => ring(p, q, !behind && z > 0));
      // Large ears lie on the side of the head, small ones stand on top of it.
      else if (s > 6) head.pair([hw - 1.4, top - r * 1.7, mid - r - 1.6], [hw + 1.6, top - r * 0.1, mid + r * 0.6 - 1.6], BALL + 0.6, (p, q, z) => ring(q, z, p > -0.5));
      else for (const at of [-1, 1]) head.solid([-3, y - r, mid + at * x * APART - r], [3, y + r, mid + at * x * APART + r], BALL + 0.6, (_p, q, z) => ring(q, z, true));
      break;
    }
    case "long": {
      const lined = (t: number, u: number, seen: boolean) => (t > 0.86 && tip !== c ? tip : seen && t > 0.24 && t < 0.86 && Math.abs(u) < 0.5 ? inner : c);
      if (side) for (const at of [-1, 1]) head.tube([[0, top - 2, mid + at * 2.2, 1.7], [0, top + s * 0.5, mid - 0.8 + at * 2.6, 2], [0, top + s, mid - 2.4 + at * 3, 1.2]], (t, _x, _y, z) => lined(t, (z + 0.5 - (mid + at * 2.4 - t * 2.4)) / 2, true));
      else head.pair([1.2, top - 2, mid - 1.8], [5.4, top + s, mid + 1.8], CUSHION - 0.6, (p, q, r) => lined((q + 1) / 2, p, !behind && r > 0));
      break;
    }
    case "flop": head.pair([hw - 2, top - s - 1.4, mid - 2], [hw + 1.6, top - 1.4, mid + 3], SOFT + 0.4, (_p, q) => (q < -0.5 ? tip : c)); break;
    case "side":
      if (side) head.pair([hw - 1.2, top - 6, mid - 4.6], [hw + 1.6, top - 2.4, mid + 0.6], BALL + 0.6, (p, q, r) => (p >= 0 && q * q + r * r < 0.3 ? inner : c));
      else head.pair([hw - 1.4, top - 6, mid - 2], [hw + s, top - 2, mid + 2], SOFT, (p, q, r) => (!behind && r > 0 && Math.abs(q) < 0.5 && Math.abs(p) < 0.7 ? inner : c));
      break;
    case "fan":
      if (side) head.pair([hw - 1.4, top - s * 1.5, mid - s * 1.1], [hw + 1.6, top, mid + s * 0.2], BALL + 0.6, (p, q, r) => (p > 0 && q * q + r * r > 0.7 ? tone(c, 0.86) : c));
      else head.pair([hw - 1.8, top - s * 1.5, mid - 3], [hw + s * 0.86, top + 0.4, mid + 0.4], SOFT, (p, q, r) => (!behind && r > 0 && p * p + q * q < 0.5 ? inner : c));
      break;
    case "tuft": topPair(head, box, [[hw - 3, top - 2, 0, 1.8], [hw - 1, top + s, -0.6, 0.7]], (t) => (t > 0.6 ? tip : c)); break;
    // Frills of a creature that lives in water: three on each side, spread like fingers.
    case "fin": for (const [i, up] of [3.4, 0, -3].entries()) head.tubes(side ? [[hw - 1, top - 5 + up * 0.5, mid - 1, 1.2], [hw + 1.2, top - 4.4 + up * 1.5, mid - 2 - s + i * 0.6, 0.9]] : [[hw - 1.4, top - 5 + up * 0.5, mid, 1.2], [hw + s - Math.abs(1 - i) * 1.2, top - 4.4 + up * 1.5, mid, 0.9]], (t) => (t > 0.66 ? tip : c)); break;
  }
}

export function paintHorns(head: Clay, box: HeadBox, { kind, c = IVORY, tip = c }: Horns): void {
  const { x: hw, y, top, front } = box, mid = rootZ(head, box), paint = (t: number) => (t > 0.66 ? tip : c), pair = (points: readonly TubePoint[], colour: Parameters<Clay["tube"]>[1] = paint) => topPair(head, box, points, colour);
  switch (kind) {
    case "bull": pair([[hw - 3, top - 2.4, 0, 1.6], [hw + 1, top - 0.6, 0, 1.3], [hw + 2.2, top + 3.8, 0, 0.7]]); break;
    case "wide": pair([[hw - 3, top - 2.4, 0, 1.6], [hw + 3, top - 1.4, 0, 1.2], [hw + 5.2, top + 3.6, 0, 0.7]]); break;
    case "goat": pair([[3, top - 1, 0, 1.4], [3.8, top + 4, -0.6, 1.2], [5.4, top + 5, -3, 0.8]], (_t, _x, v) => (v & 1 ? tone(c, 0.88) : c)); break;
    case "antlers": pair([[3.4, top - 1, 0, 1], [5, top + 3, 0, 0.9], [5.6, top + 7, 0, 0.6]]); pair([[4.6, top + 2.4, 0, 0.8], [8.6, top + 4.6, 0, 0.6]]); pair([[5, top + 4, 0, 0.7], [2.6, top + 6.4, 0, 0.5]]); break;
    case "stub": pair([[2.6, top - 1, 0, 0.8], [2.8, top + 2.6, 0, 0.8]], c); pair([[2.8, top + 3, 0, 1.4], [2.8, top + 3.6, 0, 1.3]], tip); break;
    case "devil": pair([[hw - 3.4, top - 1.8, 0, 1.5], [hw - 1, top + 2, 0, 1.1], [hw - 2, top + 5, 0, 0.6]]); break;
    case "nose": head.tube([[0, y + 5.4, front + 2.4, 1.9], [0, y + 9.4, front + 4, 0.7]], paint).tube([[0, y + 7.4, front, 1.3], [0, y + 9.6, front + 0.6, 0.6]], paint); break;
    case "brow": head.tubes([[hw - 3, top - 2, front - 2.4, 1.4], [hw - 2.4, top + 3, front + 1.6, 0.7]], paint).tube([[0, y + 4.6, front + 2, 1.3], [0, y + 7.2, front + 3.4, 0.6]], paint); break;
    case "studs": head.tubes([[hw - 1.6, top - 3, mid, 1.4], [hw + 2, top - 1, mid, 0.7]], c).tubes([[hw - 1, y + 3, mid, 1.3], [hw + 2.2, y + 2.4, mid, 0.7]], c); break;
    case "one": head.tube([[0, top - 1.4, mid, 2], [0, top + 6, mid + 0.6, 0.7]], (_t, _x, v) => (v % 3 === 0 ? tone(c, 0.86) : c)); break;
  }
}
