import { hexRgb as rgb, toneRgb as tone } from "../voxelArt/artColour.js";
import type { FigurePart } from "../figures/figure.js";
import type { Vec3 } from "../figures/placement.js";
import { BALL, Clay, CUSHION, HARD, SOFT, type PetView } from "./clay.js";
import type { Arms } from "./petLook.js";
import type { PetJoint } from "./petPose.js";

/** Arms, wings, fins and claws at a shoulder. `at` is the right shoulder, the left one mirrors it; `back` is where the back of the pet lies. */
export function armParts(view: PetView, arms: Arms, at: Vec3, back = at[2]): FigurePart<PetJoint>[] {
  return ([["armL", -1], ["armR", 1]] as const).map(([name, side]) => { const clay = new Clay(view); paintArm(clay, arms, side, at, back); return clay.part(name); });
}

const NUT = rgb("#f0b040"), NUT_CAP = rgb("#7a4a24");
/** In a picture from the side the near wing lies in front of the feet, so it must end this far above the floor or it would hang below them. */
const WING_LOW = 3.6;
function paintArm(clay: Clay, { kind, c, tip = tone(c, 0.82), size }: Arms, side: -1 | 1, [ax, y, z]: Vec3, back: number): void {
  const s = size ?? DEFAULT_SIZE[kind], x = ax * side, out = (d: number) => x + d * side, flank = clay.view === "side";
  const plate = (near: number, far: number, low: number, high: number, from: number, to: number, round: number, paint: Parameters<Clay["solid"]>[3]) =>
    clay.solid([Math.min(out(near), out(far)), low, from], [Math.max(out(near), out(far)), high, to], round, typeof paint === "function" ? (p, q, r, ...at) => paint(p * side, q, r, ...at) : paint);
  switch (kind) {
    // Folded against the body, the long feathers toward the tail. From behind the wings meet over the tail.
    case "wing":
      if (clay.view === "back") plate(1.2 - ax, 1.2, y - s * 0.9, y + 1, back - 1.6, back + 1.6, SOFT, (p, q) => (q < -0.45 + p * 0.3 ? tip : p < -0.62 ? null : Math.abs(q - 0.1) < 0.16 ? tone(c, 0.88) : c));
      else plate(-1, 1.2, Math.max(WING_LOW, y - s * 0.85), y + 1, z - s * 0.9, z + s * 0.4, CUSHION, (_p, q, r) => (r < -0.3 - q * 0.3 || q < -0.6 ? tip : c));
      break;
    // Spread to the side; seen from the side one wing stands up behind the shoulder, its fingers toward the tail.
    case "bat": for (let i = 0; i < s; i += 1) {
      const share = i / (s - 1), high = y + 1 + Math.sin(share * 2.2) * 3.4, low = high - 6 + share * 3 + (i % 3 === 0 ? 0 : 1.2), bone = (q: number) => q > 0.55 || i % 3 === 0 ? tip : c, rise = Math.sin(share * 2.3) * 8;
      if (flank) clay.solid([-1, y - 5 + share * 6 + (i % 3 === 0 ? 0 : 1.4), z - i], [1, y + 1 + rise, z + 1 - i], HARD, (_p, q) => bone(q));
      else clay.solid([Math.min(out(i), out(i + 1)), low, z - 0.6], [Math.max(out(i), out(i + 1)), high, z + 0.6], HARD, (_p, q) => bone(q));
    } break;
    // A bird's wing held open: long feathers in steps, their tips in the second colour.
    case "feather": for (let i = 0; i < s; i += 1) {
      const share = i / (s - 1), high = y + 1 + share * 5 - share ** 4 * 2, low = high - 5.4 + share * 1.8 - (i % 2), feather = (q: number) => (q < -0.3 ? tip : c);
      if (flank) clay.solid([-1, low + share * 5, z - i * 0.8], [1, high + share * 5.6, z + 1 - i * 0.8], HARD, (_p, q) => feather(q));
      else clay.solid([Math.min(out(i), out(i + 1)), low, z - 0.8], [Math.max(out(i), out(i + 1)), high, z + 0.8], HARD, (_p, q) => feather(q));
    } break;
    case "clear": for (const [far, up, r] of [[s * 0.75, s * 0.75, s * 0.36], [s * 0.7, -0.6, s * 0.24]] as const) {
      const vein = (t: number) => (t > 0.86 ? tip : c);
      if (flank) clay.tube([[x * 0.4, y, z, 0.8], [x * 0.4, y + up * 0.9, z - far * 0.8, r]], vein);
      else clay.solid([Math.min(x, out(far + r)), y + up - r, z - 1], [Math.max(x, out(far + r)), y + up + r, z], BALL, (p, q) => (p * p + q * q > 0.6 ? tip : c)).tube([[x, y, z - 0.5, 0.8], [out(far), y + up, z - 0.5, 1]], c);
    } break;
    // From the side the near hand lies on the belly: hanging down it would end below the feet.
    case "arm": clay.tube(flank ? [[x * 0.8, y, z, 1.3], [x * 0.8, y - s * 0.5, z + 1.6, 1.3]] : [[x, y, z, 1.4], [out(1.4), y - s, z + 0.6, 1.4]], (t) => (t > 0.72 ? tip : c)); break;
    // Short arms that end in two claws or a paw before the chest.
    case "tiny": clay.tube([[x, y, z, 1.1], [out(1.6), y - 1.8, z + s, 1]], (t) => (t > 0.7 ? tip : c)); break;
    case "paws": clay.tube([[x, y, z, 1.3], [out(0.6), y - 2.4, z + s * 0.6, 1.3], [x * 0.3, y - 2, z + s, 1.2]], (t) => (t > 0.7 ? tip : c)); break;
    case "nut": clay.tube([[x, y, z, 1.3], [out(0.6), y - 2.4, z + s * 0.6, 1.3], [x * 0.5, y - 2.4, z + s, 1.2]], (t) => (t > 0.7 ? tip : c)); if (side > 0) clay.solid([-2, y - 4, z + s - 1], [2, y, z + s + 2.6], BALL + 0.4, NUT).solid([-2.4, y - 1, z + s - 1], [2.4, y + 1, z + s + 2.6], SOFT, NUT_CAP); break;
    case "fin": clay.tube(flank ? [[x, y, z, 1.4], [out(0.6), y - s * 0.3, z - s * 0.8, 1.3]] : [[x, y, z, 1.3], [out(s * 0.7), y - s * 0.5, z - s * 0.5, 1.2]], (t) => (t > 0.6 ? tip : c)); break;
    // Black on black would be lost: the edge of the flipper is lighter.
    case "flipper": plate(clay.view === "back" ? -1.6 : -0.6, 1.4, y - s, y + 0.6, clay.view === "back" ? back - 1.4 : z - 2.4, clay.view === "back" ? z : z + 2, SOFT, (p, q, r) => (q < -0.7 || (flank ? r < -0.5 : p > 0.4) ? tip : c)); break;
    // From the side only one claw is seen, held up before the shell.
    case "claw": { const near = flank ? -ax * 0.7 : 0, f = flank ? 3 : 0; clay.tube([[x, y, z, 1.1], [out(3 + near), y + 1, z + 2.4 + f, 1.2]], tip).tube([[out(3.4 + near), y + 2, z + 3 + f, 2.2], [out(3 + near), y + 2 + s * 0.6, z + 4 + f, 1.9]], c).tube([[out(4.6 + near), y + s * 0.7, z + 4 + f * 1.6, 1.1], [out(3.6 + near), y + 2.4 + s, z + 4.4 + f * 1.6, 0.8]], c).tube([[out(1.6 + near), y + s * 0.7, z + 4 + f * 0.3, 1.1], [out(1.8 + near), y + 2 + s, z + 4.4 + f * 0.3, 0.8]], c); } break;
    case "branch": clay.tube(flank ? [[x, y, z - 2, 1.4], [out(1.4), y, z - 3, 1.4], [out(1.4), y + s, z - 3.4, 1.4]] : [[x, y, z, 1.6], [out(3), y, z, 1.6], [out(3.6), y + s, z, 1.5]], (t) => (t > 0.84 ? tip : c)); break;
    // Two stones: a small one at the shoulder and a heavy fist near the floor.
    case "stone": if (flank) { clay.solid([x - 4, y - s - 1, z + 3.4], [x + 4, y - s + 4, z + 9], SOFT + 0.4, (_p, q) => (q > 0.3 ? tip : c)); break; }
      clay.solid([x - 2, y - 2, z - 2], [x + 2, y + 2, z + 2], SOFT, tone(c, 0.92)).solid([out(1.4) - 2.8, y - s - 2.4, z - 1.6], [out(1.4) + 2.8, y - s + 2.8, z + 3.4], SOFT + 0.4, (_p, q) => (q > 0.3 ? tip : c)); break;
  }
}
const DEFAULT_SIZE: Record<Arms["kind"], number> = { wing: 9, bat: 10, feather: 9, clear: 9, arm: 6, tiny: 2.4, paws: 3, nut: 3.4, fin: 5, flipper: 8, claw: 4, branch: 5, stone: 4.4 };
