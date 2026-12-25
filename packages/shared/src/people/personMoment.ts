import { poseClip, type PoseClip } from "./personPoses.js";
import type { PersonPose } from "./personPose.js";

/** What is known about somebody, from which their body follows. The same for the 2D map and the 3D view. */
export type PersonActivity = {
  motion: "stand" | "walk" | "run" | "sit" | "sleep";
  /** Place in the stride, 0..1, so that feet follow the distance walked. */
  stride?: number;
  dancing?: boolean;
  handRaised?: boolean;
  /** Sits at a desk with a computer. */
  working?: boolean;
  /** Something shown on request, with the seconds since it began. */
  gesture?: { id: string; elapsedS: number };
};
/** A clip and the place in it, 0..1. `upper` replaces arms, head and face: people wave while they walk or sit. */
export type PersonMoment = { clip: PoseClip; at: number; upper?: { clip: PoseClip; at: number } };

/** @param timeS a clock in seconds; keep it still to hold the pose. @param shift 0..1, different per person, so that a crowd does not breathe in step. */
export function personMoment(activity: PersonActivity, timeS: number, shift = 0): PersonMoment {
  const { motion, gesture } = activity, playing = (id: string): { clip: PoseClip; at: number } => { const clip = poseClip(id)!; return { clip, at: wrapped(timeS / clip.lengthS + shift) }; };
  const asked = gesture && poseClip(gesture.id), shownNow = asked && (asked.loop || gesture.elapsedS < asked.lengthS) ? { clip: asked, at: wrapped(gesture.elapsedS / asked.lengthS) } : undefined;
  const base = motion === "walk" || motion === "run" ? { clip: poseClip(motion)!, at: wrapped(activity.stride ?? 0) }
    : motion === "sleep" ? playing("sleep") : motion === "sit" ? playing(activity.working ? "type" : "sit")
    : shownNow ?? playing(activity.dancing ? "dance" : "idle");
  if (motion === "sleep" || base === shownNow) return base;
  const upper = shownNow?.clip.upper ? shownNow : activity.handRaised ? playing("raise-hand") : undefined;
  return upper ? { ...base, upper } : base;
}
const wrapped = (at: number) => ((at % 1) + 1) % 1;

export function poseOf({ clip, at, upper }: PersonMoment): PersonPose {
  const pose = clip.sample(at);
  if (!upper) return pose;
  const { armL, armR, foreL, foreR, head, eyes, mouth, held } = upper.clip.sample(upper.at);
  return { ...pose, armL, armR, foreL, foreR, head, eyes, mouth, held };
}

/** The same moment at the nearest of the few pictures that a clip has on the 2D map, and a name for that picture. */
export function pictureOf(moment: PersonMoment): { id: string; moment: PersonMoment } {
  const step = ({ clip, at }: { clip: PoseClip; at: number }) => Math.floor(at * clip.frames) % clip.frames;
  const still = (part: { clip: PoseClip; at: number }) => ({ clip: part.clip, at: step(part) / part.clip.frames });
  const { upper } = moment;
  return { id: `${moment.clip.id}${step(moment)}${upper ? `+${upper.clip.id}${step(upper)}` : ""}`, moment: { ...still(moment), ...(upper && { upper: still(upper) }) } };
}
