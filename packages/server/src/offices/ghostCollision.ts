/** True when prop/car collision changes the authoritative result of a walking step. */
export function movementBlockedByProps(withProps: { x: number; z: number }, withoutProps: { x: number; z: number }): boolean {
  return Math.hypot(withoutProps.x - withProps.x, withoutProps.z - withProps.z) > 0.01;
}
