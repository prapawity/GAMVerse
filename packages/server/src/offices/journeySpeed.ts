import type { Position } from "@gammyverse/shared";

/** A walk that would take longer than this at the usual speed is walked faster. */
const LONG_WALK_S = 8;
/** Never so fast that the walk can no longer be seen. */
const FASTEST_WALK_FACTOR = 2.5;

export function routeLengthM(start: Position, points: readonly Position[]): number {
  let lengthM = 0, previous = start;
  for (const point of points) { lengthM += Math.hypot(point.x - previous.x, point.z - previous.z); previous = point; }
  return lengthM;
}

/** Short ways at the usual speed, long ones faster, so that crossing the office does not take half a minute. */
export function journeySpeedMps(usualMps: number, lengthM: number): number {
  return Math.min(usualMps * FASTEST_WALK_FACTOR, Math.max(usualMps, lengthM / LONG_WALK_S));
}
