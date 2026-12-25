import type { PersonActivity } from "@gammyverse/shared";

/** Distance of one full stride (two steps), and the fastest a short pair of legs may move. */
const STRIDE_M = 1.7, MAX_STRIDES_PER_S = 1.9;
/** @returns the place in the stride, 0..1, after walking `distanceM`. */
export const advanceStride = (stride: number, distanceM: number, deltaS: number) => (stride + Math.min(distanceM / STRIDE_M, deltaS * MAX_STRIDES_PER_S)) % 1;

export type SeenPerson = { moving: boolean; sprinting?: boolean; seated: boolean; working?: boolean; lying: boolean; dancing: boolean; handRaised?: boolean; stride: number };

/** What somebody's body does, from what the room tells about them. */
export function personActivity({ moving, sprinting, seated, working, lying, dancing, handRaised, stride }: SeenPerson): PersonActivity {
  return { motion: lying ? "sleep" : seated ? "sit" : moving ? (sprinting ? "run" : "walk") : "stand", stride, dancing, handRaised, working };
}

/**
 * Turn of a body that sits or lies on furniture whose front looks toward `seatRad`. Our own people and our furniture
 * both look south at zero. The sit pose of older imported models is made the other way round.
 */
export function restingYaw(seatRad: number, lying: boolean, model: { person?: unknown; rotationOffset: number } | undefined): number {
  if (lying || model?.person) return seatRad;
  return seatRad + (model?.rotationOffset ?? Math.PI) + Math.PI;
}
