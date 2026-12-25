import type { Position } from "@gammyverse/shared";

/** So near to a corner counts as standing on it. */
export const CORNER_REACHED_M = 0.035;

/**
 * The next corner that a person walks to. Corners that are already reached are passed over in the same tick,
 * so a walk with many corners does not stop at each of them. Undefined means: the end of the route.
 */
export function nextCorner(route: { points: readonly Position[]; index: number }, from: Position): Position | undefined {
  while (route.index < route.points.length) {
    const corner = route.points[route.index]!;
    if (Math.hypot(corner.x - from.x, corner.z - from.z) >= CORNER_REACHED_M) return corner;
    route.index += 1;
  }
  return undefined;
}
