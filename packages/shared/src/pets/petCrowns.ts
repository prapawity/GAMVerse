import { hexRgb as rgb, toneRgb as tone, type Rgb } from "../voxelArt/artColour.js";
import { BALL, CUSHION, HARD, SOFT, type Clay } from "./clay.js";
import { rootZ, topPair } from "./petEars.js";
import { INK, STALKS_LOWER, WHITE, type HeadBox } from "./petFace.js";
import type { Crown } from "./petLook.js";

const LEAF_VEIN = 1.22, PETAL = rgb("#ff6f9f"), POLLEN = rgb("#ffe066");
/** Spots of a toadstool: where on the cap, and how large. */
const SPOTS = [[-0.1, 0.9, 0, 0.42], [0.6, 0.25, 0.7, 0.36], [-0.6, 0.1, 0.75, 0.34], [-0.85, 0.2, -0.4, 0.38], [0.85, 0.3, -0.4, 0.38], [0.1, 0.3, -0.9, 0.4]] as const;
/** Moss: middle and reach on the head. It lies on the left shoulder and hangs down there, with one small patch on the right. */
const MOSS = [[-0.5, 0.72, 0, 0.62, 0.62, 1.4], [-0.92, 0.1, 0.3, 0.34, 0.55, 0.8], [-0.4, 0.2, -0.8, 0.5, 0.6, 0.8], [0.72, 0.62, -0.3, 0.26, 0.3, 0.9]] as const;

/** Manes, combs, feelers and whatever else makes a head somebody's. */
export function paintCrown(head: Clay, box: HeadBox, { kind, c, c2 = tone(c, 0.84) }: Crown): void {
  const { x: hw, y, top, back, front } = box, mid = (back + front) / 2, h = top - y, root = rootZ(head, box), side = head.view === "side";
  const lock = (px: number, py: number, pz: number, r: number, colour: Rgb = c) => head.solid([px - r, py - r, pz - r], [px + r, py + r, pz + r], SOFT, colour);
  switch (kind) {
    case "mane": head.solid([-hw - 3.4, y - 2.6, back - 1.6], [hw + 3.4, top + 3.4, front - 3], SOFT, (p, q, _r, x, yy) => (Math.max(Math.abs(p), Math.abs(q)) > 0.72 && ((x * 3 + yy * 5) % 7 + 7) % 7 < 3 ? c2 : c)); break;
    case "frill": head.solid([-hw - 3.6, y + 2, mid - 2.4], [hw + 3.6, top + 5, mid], SOFT, (p, q) => { const edge = p * p + q * q; return edge > 0.62 ? (Math.round(Math.atan2(q, p) * 3.2) & 1 ? c2 : tone(c2, 1.25)) : c; }); break;
    case "fringe": for (let i = -3; i <= 3; i += 1) head.tube([[i * 1.7, top - Math.abs(i) * 0.5, mid, 1.9], [i * 1.9, top - 1.6 - Math.abs(i) * 0.4, front - 0.6, 1.4], [i * 2.1, y + h * (i & 1 ? 0.62 : 0.7), front + 0.4, 0.8]], i & 1 ? c2 : c); break;
    case "tuft": head.tube([[0, top - 1, root, 1.8], [0.6, top + 3, root + 0.6, 0.9]], c); topPair(head, box, [[1.6, top - 1, 0, 1.3], [3, top + 1.8, 0.4, 0.7]], c2); break;
    case "comb": for (const [i, up] of [2, 3.2, 2.2].entries()) lock(0, top + up - 1, front - 3 - i * 2.4, 1.7, i === 1 ? c : c2); break;
    case "crest": for (let i = 0; i < 4; i += 1) head.tube([[0, top - 1.4, mid + 2 - i * 1.4, 1.3], [0, top + 4 - i * 0.7, mid - 1 - i * 2, 0.7]], (t) => (t > 0.66 ? c2 : c)); break;
    // Long brows that lie flat on the head and hang down behind it.
    case "sweep": head.tubes([[1.8, y + h * 0.82, front - 0.6, 0.9], [hw - 0.6, y + h * 0.74, front - 3, 1], [hw + 0.7, y + h * 0.52, back + 4, 1], [hw + (side ? 0.6 : 2.6), y + h * 0.3, back, 0.8]], c); break;
    // A thin half moon of bone, from the snout to the neck.
    case "bone": head.solid([-1, top - 4, back + 1], [1, top + 5, front - 1.6], BALL + 0.2, (_p, q, r) => (q * q + r * r > 0.6 ? c2 : c)); break;
    case "feelers": topPair(head, box, [[2, top - 1, 0, 0.5], [2.4, top + 3, 0, 0.5], [4.2, top + 5, 0.4, 0.5]], c); topPair(head, box, [[4.6, top + 5.6, 0.4, 1.1], [4.8, top + 6, 0.4, 1.1]], c2); break;
    case "leaf": head.tube([[0, top - 1, root, 0.8], [0, top + 2.4, root, 0.7]], c2); topPair(head, box, [[0.4, top + 2.4, 0, 0.8], [2.8, top + 4.2, 0, 1.6], [5.4, top + 3.8, 0, 0.6]], (t) => (t > 0.3 && t < 0.62 ? c : tone(c, 0.92))); break;
    // Two leaves as large as the ears of a hare, with a light vein.
    case "sprout": topPair(head, box, [[1, top - 1, 0, 0.9], [2.6, top + 2, 0, 1.3], [5.4, top + 5, 0, 2.6], [8.4, top + 6.6, 0, 2], [10.4, top + 6.8, 0, 0.7]], (t, x, v, z) => (t < 0.3 ? c2 : Math.abs((side ? Math.abs(z + 0.5 - root) / 0.56 : Math.abs(x + 0.5)) * 0.66 + top + 1.4 - v - 0.5) < 0.6 ? tone(c, LEAF_VEIN) : c)); break;
    case "acorn": head.dome([-hw - 1.4, top - 2.6, back - 1.4], [hw + 1.4, top + 4.6, front + 0.6], (_p, q, _r, x, v, z) => (q < -0.66 ? c2 : ((x + v) & 1) === ((z >> 1) & 1) ? tone(c, 0.88) : c), 2.2).tube([[0, top + 3.6, root, 1], [1, top + 6.6, root, 1]], c2); break;
    case "ridge": for (let i = 0; i < 4; i += 1) head.solid([-1.2, top - 1.6 - (i > 2 ? 2 : 0), front - 4 - (i + 1) * 2.4], [1.2, top + 2.6 - (i & 1) - (i > 2 ? 2 : 0), front - 4 - i * 2.4], CUSHION, i & 1 ? c2 : c); break;
    // Stiff hairs that stand up between the ears and run down the neck.
    case "bristles": for (let i = 0; i < 5; i += 1) for (const x of [-1, 0, 1]) head.tube([[x * 1.5, top - 2, front - 3 - i * 2, 1.1], [x * 2.1, top + (x ? 2.8 : 4.4) - (i & 1), front - 3.6 - i * 2.2, 0.6]], (i + x) & 1 ? c2 : c); break;
    case "cap": head.dome([-hw - 3, top - 3, back - 2.4], [hw + 3, top + 6, front + 1], (p, q, r) => (q < -0.72 ? c2 : SPOTS.some(([a, b, d, s]) => (p - a) ** 2 + (q - b) ** 2 + (r - d) ** 2 < s * s) ? WHITE : c)); break;
    case "lamp": head.tube([[0, top - 1, mid, 0.9], [0, top + 4.6, mid + 2, 0.8], [0, top + 4.4, front + 4, 0.7]], c2).solid([-2, top, front + 3], [2, top + 4, front + 7], BALL + 0.6, c); break;
    case "wool": for (const [px, py, pz, r] of [[0, 1.2, 1.6, 2.7], [3.6, 0, 1, 2.4], [-3.6, 0, 1, 2.4], [0, 1.4, -2, 2.8], [hw - 1.6, -2, -1.4, 2.2], [1.6 - hw, -2, -1.4, 2.2]] as const) lock(px, top + py, mid + pz, r, py < 0 ? c2 : c); break;
    case "leaves": for (const [px, py, pz, r] of [[0, 4.6, -1, 5], [5.6, 2, 0, 4.4], [-5.6, 2, 0, 4.4], [2.6, 2.6, 2, 3.4], [-3, 2.4, 1.8, 3.4], [0, 2, -4, 4.4]] as const) head.solid([px - r, top + py - r * 0.8, mid + pz - r], [px + r, top + py + r * 0.8, mid + pz + r], SOFT, (p, q) => (q < -0.4 ? c2 : p < 0 && q > 0.3 ? tone(c, 1.14) : c)); lock(-4, top + 2, front, 1.2, PETAL); lock(3.6, top + 4.6, front - 1.4, 1.2, PETAL); lock(5, top + 1, back + 1, 1.2, PETAL); break;
    case "dome": head.solid([-hw + 1, top - 3, back + 1], [hw - 1, top + 5, front - 1], BALL + 0.3, (_p, q, r) => (q > 0.3 && r > 0.2 ? c2 : c)); break;
    case "flame": for (const [px, tall] of [[0, 6], [3, 4], [-3, 3.6]] as const) head.tube([[px, top - 1.4, mid, 2], [px * 0.7, top + tall, mid - 1, 0.7]], (t) => (t > 0.5 ? c2 : c)); break;
    case "flower": for (const [px, pz] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as const) lock(px, top + 0.8, mid + 1 + pz, 1.5); lock(0, top + 1.4, mid + 1, 1.2, c2); break;
    // Eyes on stalks need something to sit on; the eyes themselves are painted over the balls. From the side they lie lower.
    case "stalks": head.tubes([[3.4, top - 2, mid + 1.6, 1], [3.6, top + 2, mid + 1.6, 1]], c).pair([1, top + 0.4 - (side ? STALKS_LOWER : 0), mid - 1.4], [6, top + 5.4 - (side ? STALKS_LOWER : 0), mid + 3.4], SOFT, c2); break;
    case "beardlets": for (const [i, px] of [-4, -2, 0, 2, 4].entries()) head.tube([[px, y + 3, front, 1.2], [px * 1.1, y - 1 - (i & 1), front + 1.6, 1], [px * 1.3 + (i & 1 ? 0.8 : -0.8), y - 3.4 - (i & 1), front + 1, 0.8]], i & 1 ? c2 : c); break;
    case "spout": head.tube([[0, top - 0.4, mid, 0.8], [0, top + 4.4, mid, 0.8]], c); topPair(head, box, [[0.6, top + 4.4, 0, 1.2], [3, top + 5.4, 0, 1.2], [4, top + 3, 0, 0.9]], (t) => (t > 0.6 ? c2 : c)); break;
    case "spikes": for (const [px, py, pz] of [[0, 1, 0.1], [0.55, 0.83, 0], [0.85, 0.5, -0.1], [0.98, 0, 0], [0.85, -0.5, 0], [0.4, 0.9, -0.5], [0.75, 0.4, -0.7], [0.75, -0.3, -0.7]] as const) head.tubes([[px * (hw - 0.6), y + h / 2 + py * (h / 2 - 0.6), mid + pz * (front - back) * 0.45, 0.9], [px * (hw + 2), y + h / 2 + py * (h / 2 + 2), mid + pz * (front - back) * 0.6, 0.5]], c); break;
    case "buckteeth": for (const x of [-1, 0]) for (const v of [y, y + 1, y + 2]) { const z = head.frontOf(x, y + 3); if (z !== null) head.put(x, v, z, v === y ? c2 : c).put(x < 0 ? -2 : 1, v, z, INK); } break;
    // Two small teeth that peek out of a closed mouth.
    case "fangs": for (const x of [2, -3]) for (const v of [y + 1, y]) { const z = head.frontOf(x, y + 1); if (z !== null) head.put(x, v, z, c); } break;
    case "studs": for (const a of [-1.2, -0.7, 0.7, 1.2, 2.1, 3.14, 4.2]) lock(Math.sin(a) * (hw - 1), top - 2.4, mid + Math.cos(a) * (front - back) * 0.4, 1.2); break;
    case "stalk": head.tube([[0, top - 1, root, 1], [0, top + 2.6, root, 0.9]], c).solid([-2, top + 2.4, root - 2], [2, top + 6, root + 2], BALL + 0.4, c2); break;
    // Lumps that make a boulder out of a ball.
    case "lumps": for (const [px, py, pz, r] of [[-0.42, 0.98, 0.1, 3.4], [0.5, 0.8, -0.3, 3], [0.9, 0.05, 0.2, 2.8], [-0.94, -0.2, 0, 2.6]] as const) head.solid([px * hw - r, y + h * (0.5 + py / 2) - r * 0.8, mid + pz * hw - r], [px * hw + r, y + h * (0.5 + py / 2) + r * 0.8, mid + pz * hw + r], SOFT, (_p, q) => (q > 0.3 ? c2 : c)); break;
    case "moss": head.tint([-hw - 4, y, back - 2], [hw + 4, top + 5, front + 2], HARD, (p, q, r, x, v, z) => (MOSS.some(([a, b, d, w, tall, deep]) => ((p - a) / w) ** 2 + ((q - b) / tall) ** 2 + ((r - d) / deep) ** 2 < 0.8 + (((x * 7 + z * 5) % 5 + 5) % 5) * 0.09) ? ((x + v * 2 + z) % 5 === 0 ? c2 : c) : null)); break;
    case "fern": for (const [px, up, far] of [[3, 3, 0], [-3.4, 3.4, 0.6], [0.4, 4.6, -0.6]] as const) head.tube([[1.6, top - 1, root, 0.7], [1.6 + px * 0.5, top + up, root + far, 0.9], [1.6 + px, top + up - 0.4, root + far, 0.6]], c); head.tube([[-3, top - 1, root + 1, 0.6], [-3.4, top + 3, root + 1, 0.6]], c).solid([-6, top + 3.4, root], [-1, top + 5.4, root + 2], HARD, c2).solid([-4.4, top + 2.2, root], [-2.4, top + 7, root + 2], HARD, c2).solid([-4.4, top + 3.4, root + 2], [-2.4, top + 5.4, root + 3], HARD, POLLEN); break;
    case "drop": head.tube([[0, top - 1.6, mid, 3], [0.4, top + 1.4, mid, 1.5], [1.4, top + 3.4, mid, 0.8]], c); break;
    case "crystals": for (const [px, tall, pz] of [[0, 5, 0], [3, 3.4, 1], [-3.4, 3, 0], [1.4, 2.6, 3]] as const) head.solid([px - 1.3, top - 2, root + pz - 1.3], [px + 1.3, top + tall, root + pz + 1.3], CUSHION, (p, q) => (p < 0 || q > 0.6 ? c : c2)); break;
    // Crystals that grow out of a stone toward one side.
    case "geode": for (const [px, py, tall, lean] of [[2.4, -1, 7.4, 1.4], [5.4, -3, 5, 3], [-0.6, -1, 4.4, -0.6], [-5.4, -5, 3, -2.4]] as const) head.tube([[px, top + py, root + 0.6, 1.7], [px + lean * 0.8, top + py + tall * 0.75, root + 0.6, 1.4], [px + lean, top + py + tall, root + 0.6, 0.6]], (t, x) => (x + 0.5 < px + lean * t ? c : c2)); break;
  }
}
