import { toneRgb as tone } from "../voxelArt/artColour.js";
import type { FigurePart } from "../figures/figure.js";
import type { Vec3 } from "../figures/placement.js";
import { BALL, Clay, CUSHION, HARD, SOFT, type PetView } from "./clay.js";
import type { Arms } from "./petLook.js";
import type { PetJoint } from "./petPose.js";

/** Arms, wings, fins and claws at a shoulder. `at` is the right shoulder; the left one mirrors it. */
export function armParts(view: PetView, arms: Arms, at: Vec3): FigurePart<PetJoint>[] {
  return ([["armL", -1], ["armR", 1]] as const).map(([name, side]) => { const clay = new Clay(view); paintArm(clay, arms, side, at); return clay.part(name); });
}

function paintArm(clay: Clay, { kind, c, tip = tone(c, 0.82), size }: Arms, side: -1 | 1, [ax, y, z]: Vec3): void {
  const s = size ?? DEFAULT_SIZE[kind], x = ax * side, out = (d: number) => x + d * side;
  const plate = (near: number, far: number, low: number, high: number, back: number, front: number, round: number, paint: Parameters<Clay["solid"]>[3]) =>
    clay.solid([Math.min(out(near), out(far)), low, back], [Math.max(out(near), out(far)), high, front], round, typeof paint === "function" ? (p, q, r, ...at) => paint(p * side, q, r, ...at) : paint);
  switch (kind) {
    // Folded against the body, the long feathers toward the tail.
    case "wing": plate(-1, 1.2, y - s * 0.85, y + 1, z - s * 0.9, z + s * 0.4, CUSHION, (_p, q, r) => (r < -0.3 - q * 0.3 || q < -0.6 ? tip : c)); break;
    case "bat": for (let i = 0; i < s; i += 1) { const share = i / (s - 1), high = y + 1 + Math.sin(share * 2.2) * 3.4, low = high - 6 + share * 3 + (i % 3 === 0 ? 0 : 1.2); clay.solid([Math.min(out(i), out(i + 1)), low, z - 0.6], [Math.max(out(i), out(i + 1)), high, z + 0.6], HARD, (_p, q) => (q > 0.55 || i % 3 === 0 ? tip : c)); } break;
    case "clear": for (const [far, up, r] of [[s * 0.75, s * 0.75, s * 0.36], [s * 0.7, -0.6, s * 0.24]] as const) {
      const vein = (t: number) => (t > 0.86 ? tip : c);
      if (clay.view === "side") clay.tube([[x, y, z, 0.8], [out(1), y + up * 0.8, z - far * 0.7, r]], vein);
      else clay.solid([Math.min(x, out(far + r)), y + up - r, z - 1], [Math.max(x, out(far + r)), y + up + r, z], BALL, (p, q) => (p * p + q * q > 0.6 ? tip : c)).tube([[x, y, z - 0.5, 0.8], [out(far), y + up, z - 0.5, 1]], c);
    } break;
    case "arm": clay.tube([[x, y, z, 1.4], [out(1.4), y - s, z + 0.6, 1.4]], (t) => (t > 0.72 ? tip : c)); break;
    case "tiny": clay.tube([[x, y, z, 1.1], [out(1.6), y - 1.8, z + s, 1]], (t) => (t > 0.7 ? tip : c)); break;
    case "fin": clay.tube([[x, y, z, 1.3], [out(s * 0.7), y - s * 0.5, z - s * 0.5, 1.2]], (t) => (t > 0.6 ? tip : c)); break;
    case "flipper": plate(-0.6, 1.4, y - s, y + 0.6, z - 2.4, z + 2, SOFT, (_p, q) => (q < -0.7 ? tip : c)); break;
    case "claw": clay.tube([[x, y, z, 1.1], [out(3), y + 1, z + 2.4, 1.2]], tip).tube([[out(3.4), y + 2, z + 3, 2.2], [out(3), y + 2 + s * 0.6, z + 4, 1.9]], c).tube([[out(4.6), y + s * 0.7, z + 4, 1.1], [out(3.6), y + 2.4 + s, z + 4.4, 0.8]], c).tube([[out(1.6), y + s * 0.7, z + 4, 1.1], [out(1.8), y + 2 + s, z + 4.4, 0.8]], c); break;
    case "branch": clay.tube([[x, y, z, 1.6], [out(3), y, z, 1.6], [out(3.6), y + s, z, 1.5]], (t) => (t > 0.84 ? tip : c)); break;
  }
}
const DEFAULT_SIZE: Record<Arms["kind"], number> = { wing: 9, bat: 10, clear: 9, arm: 6, tiny: 2.4, fin: 5, flipper: 8, claw: 4, branch: 5 };
