import { hexRgb as rgb, toneRgb as tone, type Rgb } from "../voxelArt/artColour.js";
import { BALL, CUSHION, HARD, SOFT, type Clay, type ClayPaint } from "./clay.js";
import { WHITE, type HeadBox } from "./petFace.js";
import type { Crown, Ears, Horns } from "./petLook.js";

const PINK = rgb("#ff9fb0"), IVORY = rgb("#fbeecb");

export function paintEars(head: Clay, box: HeadBox, { kind, c, inner = PINK, tip = c, size = 5 }: Ears): void {
  const { x: hw, top } = box, mid = (box.back + box.front) / 2 + 1, s = size;
  /** Colour of the ear, with the inside seen from the front. */
  const lined = (from: number): ClayPaint => (p, q, r) => (q > 0.62 && tip !== c ? tip : r > 0.1 && Math.abs(p) < 0.55 && q < from ? inner : c);
  // Seen from the side, an ear is a leaf that lies along the head.
  if (head.view === "side" && (kind === "round" || kind === "fan" || kind === "side")) {
    const [w, h, low] = kind === "round" ? [s * 0.8, s * 0.8, top - s * 0.55] : kind === "fan" ? [s * 1.3, s * 1.5, top - s * 1.5] : [4.4, 3.4, top - 5.4];
    head.pair([hw - 1.2, low, mid - w * (kind === "round" ? 0.5 : 0.85)], [hw + 1.2, low + h, mid + w * (kind === "round" ? 0.5 : 0.15)], BALL + 0.6, (p, q, r) => (kind !== "fan" && p >= 0 && q * q + r * r < 0.3 ? inner : c));
    return;
  }
  switch (kind) {
    // A triangle that leans outward: each layer is a little narrower.
    case "point": for (let i = 0; i < s; i += 1) {
      const w = Math.max(1, (s + 1) * (1 - i / s)), right = hw - 0.4 - i * 0.12;
      head.pair([right - w, top - 1.6 + i, mid - 2], [right, top - 0.6 + i, mid + 2], HARD, (p, _q, r) => (i >= s - 2 && tip !== c ? tip : r > 0 && i > 0 && i < s - 2 && Math.abs(p) < 0.62 ? inner : c));
    } break;
    case "round": head.pair([hw - s * 0.72, top - s * 0.5, mid - 2], [hw + s * 0.28, top + s * 0.5, mid + 2], BALL + 0.6, (p, q, r) => (r > 0 && p * p + q * q < 0.36 ? inner : c)); break;
    case "long": head.pair([1.2, top - 2, mid - 2], [5.2, top + s, mid + 2], CUSHION, lined(0.7)); break;
    case "flop": head.pair([hw - 1.4, top - s - 1, mid - 2], [hw + 1.8, top - 0.4, mid + 3], CUSHION, (_p, q) => (q < -0.5 ? tip : c)); break;
    case "side": head.pair([hw - 1, top - 5.4, mid - 2], [hw + s, top - 1.4, mid + 2], SOFT, (p, q, r) => (r > 0 && Math.abs(q) < 0.5 && Math.abs(p) < 0.7 ? inner : c)); break;
    case "fan": head.pair([hw - 1.4, top - s * 1.5, mid - 3.4], [hw + s * 0.86, top + 0.6, mid + 0.4], SOFT, (p, q, r) => (r > 0 && p * p + q * q < 0.5 ? inner : c)); break;
    // The tip hangs over, as on pigs.
    case "fold": for (let i = 0; i < s; i += 1) { const w = Math.max(1.4, s * (1 - i / (s + 1))); head.pair([hw - 0.6 - w, top + 1.6 - i, mid + i * 0.5], [hw - 0.2 + i * 0.1, top + 2.6 - i, mid + 2 + i * 0.5], HARD, i > 1 && i < s - 1 ? inner : c); } break;
    case "tuft": head.tubes([[hw - 2.6, top - 1, mid, 1.7], [hw - 0.6, top + s, mid - 0.6, 0.7]], (t) => (t > 0.6 ? tip : c)); break;
    case "fin": for (const [i, up] of [2, 0, -2.4].entries()) head.tubes([[hw - 1, top - 4 + up, mid, 1], [hw + s - i * 0.8, top - 3 + up * 1.7, mid - 1, 0.6]], (t) => (t > 0.7 ? tip : c)); break;
  }
}

export function paintHorns(head: Clay, box: HeadBox, { kind, c = IVORY, tip = c }: Horns): void {
  const { x: hw, y, top, front } = box, mid = (box.back + front) / 2, paint = (t: number) => (t > 0.66 ? tip : c);
  switch (kind) {
    case "bull": head.tubes([[hw - 2.4, top - 1.4, mid, 1.6], [hw + 1.6, top - 0.4, mid + 0.6, 1.3], [hw + 2.8, top + 3.6, mid + 1, 0.7]], paint); break;
    case "wide": head.tubes([[hw - 2.4, top - 1.6, mid, 1.6], [hw + 3.4, top - 1.6, mid + 0.6, 1.2], [hw + 5.6, top + 3.4, mid + 1, 0.7]], paint); break;
    case "goat": head.tubes([[3, top - 1, mid + 1, 1.4], [3.8, top + 3.4, mid, 1.2], [4.8, top + 4, mid - 3.4, 0.8]], (_t, _x, v) => (v & 1 ? tone(c, 0.88) : c)); break;
    case "antlers": head.tubes([[3.4, top - 1, mid, 1], [5, top + 3, mid - 0.6, 0.9], [5.6, top + 7, mid - 1, 0.6]], paint).tubes([[4.6, top + 2.4, mid, 0.8], [8.6, top + 4.6, mid, 0.6]], paint).tubes([[5, top + 4, mid, 0.7], [2.6, top + 6.4, mid, 0.5]], paint).tubes([[4.4, top + 2, mid, 0.7], [5, top + 4.4, mid + 4.4, 0.6]], paint).tubes([[5, top + 4, mid, 0.7], [5.4, top + 5.4, mid - 4.4, 0.6]], paint); break;
    case "stub": head.tubes([[3, top - 1, mid, 0.9], [3.2, top + 2.4, mid, 0.9]], c).pair([2, top + 2, mid - 1.4], [4.6, top + 4.4, mid + 1.4], CUSHION, tip); break;
    case "devil": head.tubes([[hw - 3, top - 1.4, mid + 1, 1.5], [hw - 0.6, top + 1.6, mid + 1, 1.1], [hw - 1.6, top + 4.4, mid + 1, 0.6]], paint); break;
    case "nose": head.tube([[0, box.y + 5.4, front + 2.4, 1.9], [0, box.y + 9.4, front + 4, 0.7]], paint).tube([[0, box.y + 7.4, front, 1.3], [0, box.y + 9.6, front + 0.6, 0.6]], paint); break;
    case "brow": head.tubes([[hw - 3, top - 2, front - 2.4, 1.4], [hw - 2.4, top + 2.6, front + 1.6, 0.7]], paint).tube([[0, box.y + 4.6, front + 2, 1.3], [0, box.y + 7.2, front + 3.4, 0.6]], paint); break;
    case "studs": head.tubes([[hw - 1, top - 2, mid - 1, 1.4], [hw + 2.4, top - 0.6, mid - 1.6, 0.7]], c).tubes([[hw - 1, y + 3, mid - 1, 1.3], [hw + 2.2, y + 2.4, mid - 1.6, 0.7]], c); break;
    case "one": head.tube([[0, top - 1.4, mid + 1.4, 2], [0, top + 5, mid + 2.4, 0.7]], (_t, _x, v) => (v % 3 === 0 ? tone(c, 0.86) : c)); break;
  }
}

/** Manes, combs, feelers and whatever else makes a head somebody's. */
export function paintCrown(head: Clay, box: HeadBox, { kind, c, c2 = tone(c, 0.84) }: Crown): void {
  const { x: hw, y, top, back, front } = box, mid = (back + front) / 2, h = top - y;
  const lock = (px: number, py: number, pz: number, r: number, colour: Rgb = c) => head.solid([px - r, py - r, pz - r], [px + r, py + r, pz + r], SOFT, colour);
  switch (kind) {
    case "mane": head.solid([-hw - 3.4, y - 2.6, back - 1.6], [hw + 3.4, top + 3.4, front - 3], SOFT, (p, q, _r, x, yy) => (Math.max(Math.abs(p), Math.abs(q)) > 0.72 && ((x * 3 + yy * 5) % 7 + 7) % 7 < 3 ? c2 : c)); break;
    case "frill": head.solid([-hw - 3.6, y + 2, mid - 2.4], [hw + 3.6, top + 5, mid], SOFT, (p, q) => { const edge = p * p + q * q; return edge > 0.62 ? (Math.round(Math.atan2(q, p) * 3.2) & 1 ? c2 : tone(c2, 1.25)) : c; }); break;
    case "fringe": for (let i = -3; i <= 3; i += 1) head.tube([[i * 1.7, top + 0.6, mid, 1.7], [i * 1.9, top - 1.4, front, 1.3], [i * 2.1, y + h * (i & 1 ? 0.62 : 0.7), front + 0.4, 0.8]], i & 1 ? c2 : c); break;
    case "tuft": head.tube([[0, top - 1, mid + 1, 1.8], [0.6, top + 2.4, mid + 1.6, 0.9]], c).tubes([[1.4, top - 1, mid + 1, 1.3], [2.6, top + 1.4, mid + 1.6, 0.7]], c2); break;
    case "comb": for (const [i, up] of [2.2, 3.4, 2.4].entries()) lock(0, top + up - 1, front - 3 - i * 2.4, 1.7, i === 1 ? c : c2); break;
    case "crest": for (let i = 0; i < 4; i += 1) head.tube([[0, top - 1.4, mid + 2 - i * 1.4, 1.3], [0, top + 4 - i * 0.7, mid - 1 - i * 2, 0.7]], (t) => (t > 0.66 ? c2 : c)); break;
    case "feelers": head.tubes([[2.4, top - 1, mid + 2, 0.7], [3.6, top + 3, mid + 3, 0.6]], c).pair([2.4, top + 2.4, mid + 2], [5, top + 5, mid + 4.6], BALL + 0.4, c2); break;
    case "leaf": head.tube([[0, top - 1, mid, 0.8], [0, top + 2, mid, 0.7]], c2).tubes([[0.4, top + 2, mid, 0.8], [2.6, top + 3.6, mid, 1.5], [5, top + 3.4, mid, 0.6]], (t) => (t > 0.3 && t < 0.62 ? c : tone(c, 0.92))); break;
    case "ridge": for (let i = 0; i < 4; i += 1) head.solid([-1.2, top - 1.6 - (i > 2 ? 2 : 0), front - 4 - (i + 1) * 2.4], [1.2, top + 2.4 - (i & 1) - (i > 2 ? 2 : 0), front - 4 - i * 2.4], CUSHION, i & 1 ? c2 : c); break;
    case "cap": head.solid([-hw - 3, top - 3, back - 2.4], [hw + 3, top + 6, front + 1], SOFT, (p, q, r) => (q < -0.72 ? c2 : [[-0.1, 0.9, 0, 0.42], [0.6, 0.25, 0.7, 0.36], [-0.6, 0.1, 0.75, 0.34], [-0.85, 0.2, -0.4, 0.38], [0.85, 0.3, -0.4, 0.38], [0.1, 0.3, -0.9, 0.4]].some(([a, b, d, s]) => (p - a!) ** 2 + (q - b!) ** 2 + (r - d!) ** 2 < s! * s!) ? WHITE : c)); break;
    case "lamp": head.tube([[0, top - 1, mid, 0.9], [0, top + 4.6, mid + 2, 0.8], [0, top + 4.4, front + 4, 0.7]], c2).solid([-2, top, front + 3], [2, top + 4, front + 7], BALL + 0.6, c); break;
    case "wool": for (const [px, py, pz, r] of [[0, 1.4, 1.6, 2.7], [3.6, 0.6, 1, 2.4], [-3.6, 0.6, 1, 2.4], [0, 1.6, -2, 2.8], [hw - 1, -1, -1.4, 2.2], [1 - hw, -1, -1.4, 2.2]] as const) lock(px, top + py, mid + pz, r, py < 0 ? c2 : c); break;
    case "leaves": for (const [px, py, pz, r] of [[0, 3.4, 0, 4.2], [5, 1, 1, 3.8], [-5, 1, 1, 3.8], [2.6, 1.6, 3.6, 3], [-3, 1.4, 3.4, 3], [0, 1, -4, 3.8]] as const) lock(px, top + py, mid + pz, r, (px + py) % 2 > 0.5 ? c2 : c); break;
    case "dome": head.solid([-hw + 1, top - 3, back + 1], [hw - 1, top + 5, front - 1], BALL + 0.3, (_p, q, r) => (q > 0.3 && r > 0.2 ? c2 : c)); break;
    case "flame": for (const [px, tall] of [[0, 6], [3, 4], [-3, 3.6]] as const) head.tube([[px, top - 1.4, mid, 2], [px * 0.7, top + tall, mid - 1, 0.7]], (t) => (t > 0.5 ? c2 : c)); break;
    case "flower": for (const [px, pz] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as const) lock(px, top + 0.8, mid + 1 + pz, 1.5); lock(0, top + 1.4, mid + 1, 1.2, c2); break;
    case "eyebrows": head.tubes([[1.6, top - 2.2, front - 0.6, 0.8], [hw, top - 0.6, front - 1.6, 0.9], [hw + 3.4, top + 1.4, front - 4, 0.6]], c); break;
    // Eyes on stalks need something to sit on; the eyes themselves are painted over the balls.
    case "stalks": head.tubes([[3.4, top - 2, mid + 1.6, 1], [3.6, top + 2, mid + 1.6, 1]], c).pair([1, top + 0.4, mid - 1.4], [6, top + 5.4, mid + 3.4], SOFT, c2); break;
    case "beardlets": for (const [i, px] of [-4, -2, 0, 2, 4].entries()) head.tube([[px, y + 3, front, 1.2], [px * 1.1, y - 1 - (i & 1), front + 1.6, 1], [px * 1.3 + (i & 1 ? 0.8 : -0.8), y - 3.4 - (i & 1), front + 1, 0.8]], i & 1 ? c2 : c); break;
    case "spout": head.tube([[0, top - 0.4, mid, 0.8], [0, top + 4.4, mid, 0.8]], c).tubes([[0.6, top + 4.4, mid, 1.2], [3, top + 5.4, mid, 1.2], [4, top + 3, mid, 0.9]], (t) => (t > 0.6 ? c2 : c)); break;
    case "spikes": for (const [px, py, pz] of [[0, 1, 0.1], [0.55, 0.83, 0], [0.85, 0.5, -0.1], [0.98, 0, 0], [0.85, -0.5, 0], [0.4, 0.9, -0.5], [0.75, 0.4, -0.7], [0.75, -0.3, -0.7]] as const) head.tubes([[px * (hw - 0.6), y + h / 2 + py * (h / 2 - 0.6), mid + pz * (front - back) * 0.45, 0.9], [px * (hw + 2), y + h / 2 + py * (h / 2 + 2), mid + pz * (front - back) * 0.6, 0.5]], c); break;
    case "buckteeth": for (const x of [-1, 0]) for (const v of [y, y + 1, y + 2]) { const z = head.frontOf(x, y + 3); if (z !== null) head.put(x, v, z, v === y ? c2 : c); } break;
    // Two small teeth that peek out of a closed mouth.
    case "fangs": for (const x of [2, -3]) for (const v of [y + 1, y]) { const z = head.frontOf(x, y + 1); if (z !== null) head.put(x, v, z, c); } break;
    case "studs": for (const a of [-1.2, -0.7, 0.7, 1.2, 2.1, 3.14, 4.2]) lock(Math.sin(a) * (hw - 0.4), top - 2, mid + Math.cos(a) * (front - back) * 0.44, 1.2); break;
    case "stalk": head.tube([[0, top - 1, mid + 1, 1], [0, top + 2, mid + 1, 0.9]], c).solid([-2, top + 1.6, mid - 1], [2, top + 5, mid + 3], BALL + 0.4, c2); break;
    case "moss": head.solid([-hw - 0.4, top - 2.4, back - 0.4], [hw + 0.4, top + 1.4, front + 0.4], CUSHION, (_p, q, _r, x, v, z) => (q < 0 && ((x * 7 + z * 5) % 5 + 5) % 5 < 2 + (v & 1) ? null : ((x >> 1) + (z >> 1)) % 3 === 0 ? c2 : c)); break;
    case "drop": head.tube([[0, top - 1.6, mid, 3], [0.4, top + 1.4, mid, 1.5], [1.4, top + 3.4, mid, 0.8]], c); break;
    case "crystals": for (const [px, tall, pz] of [[0, 5, 0], [3, 3.4, 1], [-3.4, 3, 0], [1.4, 2.6, 3]] as const) head.solid([px - 1.3, top - 2, mid + pz - 1.3], [px + 1.3, top + tall, mid + pz + 1.3], CUSHION, (p, q) => (p < 0 || q > 0.6 ? c : c2)); break;
  }
}
