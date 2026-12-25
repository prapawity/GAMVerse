import type { Vec3 } from "../figures/placement.js";
import { JOINTS } from "./personBody.js";
import type { Hand, PersonPose } from "./personPose.js";

const SHOULDER: Vec3 = JOINTS.shoulder, UPPER = JOINTS.shoulder[1] - JOINTS.elbow[1], FORE = JOINTS.elbow[1] - JOINTS.palm[1];
/** Arms that hang down. */
export const PALM_REST: Vec3 = JOINTS.palm, ELBOW_REST: Vec3 = JOINTS.elbow;
/** Elbows go down, a little out and back. */
const ELBOW_DOWN: Vec3 = [0.5, -1, -0.35];
const NEARLY_STRAIGHT = 0.999, SMALL = 1e-4;

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const plus = (a: Vec3, b: Vec3, k: number): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const times = ([x, y, z]: Vec3, k: number): Vec3 => [x * k, y * k, z * k];
const unit = (v: Vec3): Vec3 => { const n = Math.hypot(...v) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
/** The turn that brings a hanging limb into a direction. */
const turnTo = ([x, y, z]: Vec3): Vec3 => [Math.atan2(-z, -y), 0, Math.asin(Math.max(-1, Math.min(1, x)))];

/**
 * Turns the upper arm into one direction and the forearm into another, and moves the shoulder. `longer` moves the forearm
 * on along itself. Numbers for the right side.
 */
function bentArm(hand: Hand, upper: Vec3, fore: Vec3, shift: Vec3, longer = 0): PersonPose {
  const turn = turnTo(upper), a = Math.cos(turn[0]), b = Math.sin(turn[0]), e = Math.cos(turn[2]), f = Math.sin(turn[2]), side = hand === "R" ? 1 : -1;
  // The forearm hangs on the upper arm, so its direction is seen from there.
  const seen: Vec3 = [e * fore[0] + a * f * fore[1] + f * b * fore[2], -f * fore[0] + a * e * fore[1] + e * b * fore[2], -b * fore[1] + a * fore[2]], bent = turnTo(seen);
  return { [`arm${hand}`]: { turn: [turn[0], 0, turn[2] * side], shift: [shift[0] * side, shift[1], shift[2]] }, [`fore${hand}`]: { turn: [bent[0], 0, bent[2] * side], ...(longer && { shift: [seen[0] * longer * side, seen[1] * longer, seen[2] * longer] }) } };
}

/**
 * Bends an arm so that its palm lies at a point of the trunk's space (x is counted outward, so both arms take the same
 * numbers). Arms are short: what is out of reach is reached by moving the shoulder.
 */
export function armTo(hand: Hand, palm: Vec3, elbow: Vec3 = ELBOW_DOWN): PersonPose {
  const way = plus(palm, SHOULDER, -1), far = Math.hypot(...way), ahead = unit(way), reach = Math.min(Math.max(far, UPPER - FORE + SMALL), (UPPER + FORE) * NEARLY_STRAIGHT);
  const along = (UPPER ** 2 + reach ** 2 - FORE ** 2) / (2 * reach), aside = Math.sqrt(Math.max(0, UPPER ** 2 - along ** 2)), out = unit(plus(elbow, ahead, -dot(elbow, ahead)));
  const upper = unit(plus(times(ahead, along), out, aside)), fore = unit(plus(times(ahead, reach), upper, -UPPER));
  return bentArm(hand, upper, fore, times(ahead, Math.max(0, far - reach)));
}
/** The same with a given direction of the forearm: a hand that is held up, or two that are pressed together. */
export function handTo(hand: Hand, palm: Vec3, forearm: Vec3): PersonPose {
  const fore = unit(forearm), way = plus(plus(palm, fore, -FORE), SHOULDER, -1), upper = unit(way);
  return bentArm(hand, upper, fore, plus(way, upper, -UPPER));
}
/** The same through a given elbow, however far that is: for pictures, which stretch the sleeves (personPicture.ts). */
export function longArm(hand: Hand, palm: Vec3, elbow: Vec3): PersonPose {
  const upper = plus(elbow, SHOULDER, -1), fore = plus(palm, elbow, -1);
  return bentArm(hand, unit(upper), unit(fore), times(unit(upper), Math.hypot(...upper) - UPPER), Math.hypot(...fore) - FORE);
}
/** Both palms at the same place of their side. */
export const armsTo = (palm: Vec3, elbow?: Vec3): PersonPose => ({ ...armTo("L", palm, elbow), ...armTo("R", palm, elbow) });
export const handsTo = (palm: Vec3, forearm: Vec3): PersonPose => ({ ...handTo("L", palm, forearm), ...handTo("R", palm, forearm) });
export const between = (from: Vec3, to: Vec3, t: number): Vec3 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
