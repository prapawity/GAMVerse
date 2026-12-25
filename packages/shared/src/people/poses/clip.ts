import type { Vec3 } from "../../figures/placement.js";
import { armTo, between, ELBOW_REST, longArm, PALM_REST } from "../armReach.js";
import { ART_LIFT } from "../../voxelArt/spriteBake.js";
import type { Hand, PersonPose } from "../personPose.js";

export type PoseClip = {
  id: string;
  lengthS: number;
  /** Repeats until something else happens; otherwise it plays once. */
  loop: boolean;
  /** Arms, head and face alone tell what it is, so it can be shown while walking or sitting. */
  upper: boolean;
  /** Pictures of the cycle on the 2D map. The 3D figure moves smoothly. */
  frames: number;
  /** Where each picture begins, 0..1, when they do not last equally long: a blink is short. */
  beats?: readonly number[];
  /** What happens to a thing in the hand: the arm keeps carrying it, the other hand makes the gesture, or it is put away. */
  carried?: "stays" | "other-hand" | "away";
  /** Arms that the clip moves. The others go on with what they did. */
  arms: readonly Hand[];
  /** The pose at a point of the cycle, 0..1. */
  sample: (at: number) => PersonPose;
};
type Options = Partial<Pick<PoseClip, "loop" | "upper" | "beats" | "carried">>;

export function clip<Id extends string>(id: Id, lengthS: number, frames: number, sample: PoseClip["sample"], { loop = true, upper = false, ...rest }: Options = {}): PoseClip & { id: Id } {
  const pose = sample(0.5), arms = (["L", "R"] as const).filter((hand) => pose[`arm${hand}`]);
  return { id, lengthS, sample, loop, upper, arms, carried: arms.length > 1 ? "away" : "other-hand", ...rest, frames: rest.beats?.length ?? frames };
}

export const { sin, cos, PI, abs, max, min } = Math, FULL = PI * 2;
export const smooth = (t: number) => { const q = min(1, max(0, t)); return q * q * (3 - 2 * q); };
/** 0 → 1 → 0 with soft ends between two points of the cycle. */
export const during = (at: number, from: number, to: number, soft = 0.12) => smooth((at - from) / soft) * smooth((to - at) / soft);
/** An arm on its way from hanging down (0) to a place (1). */
export const raised = (hand: Hand, to: Vec3, t: number, elbow?: Vec3) => armTo(hand, between(PALM_REST, to, t), elbow);
/** The same for pictures, through an elbow: the sleeve gets as long as it must (PersonPose.flat and .side). */
export const reached = (hand: Hand, to: Vec3, elbow: Vec3, t = 1) => longArm(hand, between(PALM_REST, to, t), between(ELBOW_REST, elbow, t));
export const bothReached = (to: Vec3, elbow: Vec3, t = 1) => ({ ...reached("L", to, elbow, t), ...reached("R", to, elbow, t) });
/** How far from the middle of the body hands are in pictures from the side: the near one before the trunk, the far one behind its edge. */
const OUTWARD = { R: 7, L: 3 } as const;
/** For PersonPose.side: a palm so far ahead of the body and above the floor in pixels. The right hand is the one near the viewer. */
export const asideAt = (hand: Hand, [ahead, up]: readonly [number, number], elbow: readonly [number, number], t = 1) => {
  const at = ([z, y]: readonly [number, number], out: number): Vec3 => [out, (y + (hand === "R" ? out : -out)) / ART_LIFT, z];
  return reached(hand, at([ahead, up], OUTWARD[hand]), at(elbow, OUTWARD[hand] + 2), t);
};
/** Open and shut like somebody who speaks: a few syllables, then a breath. */
export const speaks = (at: number) => at < 0.8 && sin(at * FULL * 4) > 0;
