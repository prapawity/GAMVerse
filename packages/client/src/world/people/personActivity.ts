import type { PersonActivity } from "@gammyverse/shared";

/** The figure in the profile waves once when it is chosen, unless the reader wants little motion. */
export const greeting = (shownS: number, reduceMotion: boolean): PersonActivity => ({ motion: "stand", ...(reduceMotion ? {} : { gesture: { id: "wave", elapsedS: shownS } }) });

/** Distance of one full stride (two steps), and the fastest a short pair of legs may move. */
const STRIDE_M = 1.7, MAX_STRIDES_PER_S = 1.9;
/** @returns the place in the stride, 0..1, after walking `distanceM`. */
export const advanceStride = (stride: number, distanceM: number, deltaS: number) => (stride + Math.min(distanceM / STRIDE_M, deltaS * MAX_STRIDES_PER_S)) % 1;

export type SeenPerson = { moving: boolean; sprinting?: boolean; seated: boolean; working?: boolean; lying: boolean; dancing: boolean; handRaised?: boolean; stride: number } & Pick<PersonActivity, "talking" | "gesture" | "thing">;

/** What somebody's body does, from what the room tells about them. */
export function personActivity({ moving, sprinting, seated, working, lying, dancing, handRaised, stride, talking, gesture, thing }: SeenPerson): PersonActivity {
  return { motion: lying ? "sleep" : seated ? "sit" : moving ? (sprinting ? "run" : "walk") : "stand", stride, dancing, handRaised, working, talking, gesture, thing };
}
