/** Which way the held keys turn the view through one's own eyes: -1 left, 1 right. In a vehicle A and D steer as well. */
export function turnDirection(keys: ReadonlySet<string>, driving = false): -1 | 0 | 1 {
  const left = keys.has("ArrowLeft") || (driving && keys.has("KeyA")), right = keys.has("ArrowRight") || (driving && keys.has("KeyD"));
  return left === right ? 0 : right ? 1 : -1;
}

/** Steps to the side: A and D. The left and right arrows turn, and a vehicle cannot go sideways. */
export function sideStep(keys: ReadonlySet<string>, driving = false): -1 | 0 | 1 {
  if (driving || keys.has("KeyA") === keys.has("KeyD")) return 0;
  return keys.has("KeyD") ? 1 : -1;
}

/** On the way in the direction of the map is kept, on the way back it is given back: the map looks as one left it. */
export function throughOwnEyes(entering: boolean, yawRad: number, keptRad: number | null): { yawRad: number; keptRad: number | null } {
  return entering ? { yawRad, keptRad: yawRad } : { yawRad: keptRad ?? yawRad, keptRad: null };
}
