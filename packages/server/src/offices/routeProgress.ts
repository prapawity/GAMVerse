import { movePlayer, type Position, type WorldConfig } from "@gammyverse/shared";

/** So near to a corner counts as standing on it. */
const CORNER_REACHED_M = 0.035;
/** A person who gets less than this part of the way that the time allows is held up by something. */
const HELD_UP_SHARE = 0.01;
/** Rounding can leave a rest of time too short to go anywhere in. */
const TIME_REST_S = 1e-6;

export type WalkedRoute = { points: readonly Position[]; index: number };
export type RouteStep = {
  /** Where the person is after this tick. */
  position: Position;
  /** Unit vector of the last movement; both 0 when the person did not move. */
  heading: Position;
  /** The last point is reached. */
  arrived: boolean;
  heldUp: boolean;
};

/** Walks along a route for one tick. The time is used up over as many corners as fit in, so corners cost no time. */
export function walkAlong(route: WalkedRoute, from: Position, seconds: number, world: WorldConfig): RouteStep {
  let position = from, heading = { x: 0, z: 0 }, left = seconds;
  while (route.index < route.points.length) {
    const corner = route.points[route.index]!;
    const dx = corner.x - position.x, dz = corner.z - position.z, distance = Math.hypot(dx, dz);
    if (distance < CORNER_REACHED_M) { route.index += 1; continue; }
    if (left < TIME_REST_S) return { position, heading, arrived: false, heldUp: false };
    heading = { x: dx / distance, z: dz / distance };
    const time = Math.min(left, distance / world.movementSpeed);
    const next = movePlayer(position, heading, time, world);
    const moved = Math.hypot(next.x - position.x, next.z - position.z);
    position = next;
    left -= time;
    if (moved < time * world.movementSpeed * HELD_UP_SHARE) return { position, heading, arrived: false, heldUp: true };
  }
  return { position, heading, arrived: true, heldUp: false };
}
