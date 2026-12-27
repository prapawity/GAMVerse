import type { MovementInput } from "./inputDelivery.js";

/** An idle or invalid intent skips movement and boundary correction entirely. */
export const NO_MOVEMENT_DELTA = Object.freeze({ x: 0, z: 0 });

/** The intended displacement before collision, shared by simulation and presentation. */
export function movementDelta(
  input: Pick<MovementInput, "x" | "z">,
  deltaSeconds: number,
  speedMps: number,
): { x: number; z: number } {
  const inputLength = Math.hypot(input.x, input.z);
  if (!Number.isFinite(inputLength) || inputLength === 0) return NO_MOVEMENT_DELTA;
  const scale = Math.min(inputLength, 1);
  return {
    x: (input.x / inputLength) * scale * speedMps * deltaSeconds,
    z: (input.z / inputLength) * scale * speedMps * deltaSeconds,
  };
}
