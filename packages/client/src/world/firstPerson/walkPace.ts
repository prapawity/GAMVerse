// How fast one walks while looking through one's own eyes. The full walking speed of 6 m/s is right from above, but at
// eye level it is a sprint: walls rush past and nobody can stop in front of a door. The browser only asks for less; the
// server still decides about every step.

/** Share of the full walking intent: 2.4 m/s instead of 6. Shift walks with the full one. */
export const CALM_WALK_SHARE = 0.4;
/** Time in which a walk gets going and comes to rest. */
export const WALK_EASE_S = 0.2;
/** Between two steps never more time than this counts, and the first step counts as this long. */
const LONGEST_STEP_S = 0.05;
const AT_REST = 0.02;

/** What is asked for right now, seen from the eyes: to the right and forward, together at most 1. */
export type WalkPace = { right: number; forward: number; atMs: number };

/** The next step on the way to the held keys. Null while standing still. */
export function stepWalk(last: WalkPace | null, held: { right: number; forward: number }, brisk: boolean, nowMs: number): WalkPace | null {
  const length = Math.hypot(held.right, held.forward), share = length > 0 ? (brisk ? 1 : CALM_WALK_SHARE) / length : 0;
  const right = last?.right ?? 0, forward = last?.forward ?? 0, toRight = held.right * share - right, toForward = held.forward * share - forward, missing = Math.hypot(toRight, toForward);
  const stepS = last ? Math.min(LONGEST_STEP_S, Math.max(0, (nowMs - last.atMs) / 1000)) : LONGEST_STEP_S;
  const change = (stepS / WALK_EASE_S) * Math.max(CALM_WALK_SHARE, Math.hypot(right, forward), length * share), part = missing > change ? change / missing : 1;
  const next = { right: right + toRight * part, forward: forward + toForward * part, atMs: nowMs };
  return length === 0 && Math.hypot(next.right, next.forward) < AT_REST ? null : next;
}
