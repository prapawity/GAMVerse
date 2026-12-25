import { gestureOf } from "./gestures.js";
import { HOLDS, type Carrying } from "./personHolds.js";
import { mirroredPose, takeLimbs, type Hand, type PersonPose } from "./personPose.js";
import { poseClip, type PoseClip } from "./personPoses.js";
import { handThing, type HandThing, type HandThingId } from "./things/index.js";

/** What is known about somebody, from which their body follows. The same for the 2D map and the 3D view. */
export type PersonActivity = {
  motion: "stand" | "walk" | "run" | "sit" | "sleep";
  /** Place in the stride, 0..1, so that feet follow the distance walked. */
  stride?: number;
  dancing?: boolean;
  handRaised?: boolean;
  /** Is heard right now. */
  talking?: boolean;
  /** Sits at a desk with a computer. */
  working?: boolean;
  /** Something shown on request, with the seconds since it began. */
  gesture?: { id: string; elapsedS: number };
  /** Id of the thing in the hand (HAND_THINGS); an unknown one is an empty hand. */
  thing?: string;
};
type Playing = { clip: PoseClip; at: number };
/**
 * A clip and the place in it, 0..1. `upper` lies over it: a gesture takes the arms it names, head and face, and the
 * whole body of somebody who only stands. What the arms do that no gesture takes follows from the thing they carry.
 */
export type PersonMoment = Playing & { upper?: Playing & { arms: readonly Hand[]; mirrored: boolean }; thing?: HandThingId };

/** @param timeS a clock in seconds; keep it still to hold the pose. @param shift 0..1, different per person, so that a crowd does not breathe in step. */
export function personMoment(activity: PersonActivity, timeS: number, shift = 0): PersonMoment {
  const { motion, gesture } = activity, playing = (id: string): Playing => { const clip = poseClip(id)!; return { clip, at: wrapped(timeS / clip.lengthS + shift) }; };
  if (motion === "sleep") return playing("sleep");
  const base = motion === "walk" || motion === "run" ? { clip: poseClip(motion)!, at: wrapped(activity.stride ?? 0) } : playing(motion === "stand" ? "idle" : activity.working ? "type" : "sit");
  const asked = gesture && poseClip(gesture.id), fits = (clip: PoseClip) => clip.upper || motion === "stand";
  const upper = asked && fits(asked) && (asked.loop || gesture.elapsedS < asked.lengthS) ? { clip: asked, at: wrapped(gesture.elapsedS / asked.lengthS) }
    : activity.dancing && motion === "stand" ? playing("dance") : activity.handRaised ? playing("raise-hand") : activity.talking ? playing("talk") : undefined;
  // Hands on the keyboard have put the thing down.
  const carried = activity.thing && !(motion === "sit" && activity.working) ? handThing(activity.thing) : undefined;
  return upper ? { ...base, ...gestureWith(upper, carried) } : carried ? { ...base, thing: carried.id } : base;
}
const wrapped = (at: number) => ((at % 1) + 1) % 1;

/** Which arms a gesture takes, and what becomes of the thing in the hand. */
function gestureWith({ clip, at }: Playing, carried: HandThing | undefined): Pick<PersonMoment, "upper" | "thing"> {
  const needs = gestureOf(clip.id)?.thing, using = carried?.use === clip.id ? carried : needs && handThing(needs), full = { clip, at, arms: clip.arms, mirrored: false };
  // A bowl stays in both hands while its owner eats from it.
  if (using) return { upper: HOLDS[using.hold].hands.length > clip.arms.length ? { ...full, arms: [] } : full, thing: using.id };
  if (!carried) return { upper: full };
  const { hands } = HOLDS[carried.hold], free = (arms: readonly Hand[]) => arms.filter((hand) => !hands.includes(hand));
  if (clip.carried === "stays" || !clip.arms.some((hand) => hands.includes(hand))) return { upper: { ...full, arms: free(clip.arms) }, thing: carried.id };
  if (clip.carried === "other-hand" && hands.length === 1) return { upper: { ...full, arms: free(["L", "R"]), mirrored: true }, thing: carried.id };
  return { upper: full };
}

const WHOLE_BODY = ["body", "head", "legL", "legR", "shinL", "shinR"] as const, HEAD = ["head"] as const;
const armsOf = (hands: readonly Hand[]) => hands.flatMap((hand) => [`arm${hand}`, `fore${hand}`] as const);
export function poseOf({ clip, at, upper, thing }: PersonMoment): PersonPose {
  const pose: PersonPose = { ...clip.sample(at) }, over = upper && (upper.mirrored ? mirroredPose(upper.clip.sample(upper.at)) : upper.clip.sample(upper.at));
  if (thing) {
    const doing: Carrying = clip.id === "walk" || clip.id === "run" ? "walk" : clip.id === "sit" || clip.id === "type" ? "sit" : "stand", { arms, hands } = HOLDS[handThing(thing)!.hold];
    takeLimbs(pose, arms(doing, doing === "walk" ? Math.sin(at * Math.PI * 2) : 0), [...armsOf(hands), "held"]);
  }
  if (!over || !upper) return pose;
  takeLimbs(pose, over, (clip.id === "idle" ? WHOLE_BODY : HEAD).filter((joint) => over[joint]));
  takeLimbs(pose, over, armsOf(upper.arms));
  if (upper.arms.includes("R") && !upper.mirrored) takeLimbs(pose, over, ["held"]);
  const shape = (hand: Hand) => (upper.arms.includes(hand) ? over.shapes?.[hand] : undefined);
  return { ...pose, eyes: over.eyes ?? pose.eyes, mouth: over.mouth, pressed: over.pressed && upper.arms.length > 1, shapes: { L: shape("L"), R: shape("R") }, inUse: over.inUse && thing !== undefined && handThing(thing)!.use === upper.clip.id };
}

/** The same moment at the nearest of the few pictures that a clip has on the 2D map, and a name for that picture. */
export function pictureOf(moment: PersonMoment): { id: string; moment: PersonMoment } {
  const { clip, upper, thing } = moment, step = upper && clip.id === "idle" ? 0 : stepOf(moment), still = { clip, at: startOf(clip, step) };
  if (!upper) return { id: `${clip.id}${step}${thing ? `*${thing}` : ""}`, moment: { ...still, ...(thing && { thing }) } };
  const over = stepOf(upper);
  return { id: `${clip.id}${step}+${upper.clip.id}${over}${thing ? `*${thing}` : ""}`, moment: { ...still, upper: { ...upper, at: startOf(upper.clip, over) }, ...(thing && { thing }) } };
}
/** Rounding must not push the start of a picture back into the one before. */
const TINY = 1e-9;
const stepOf = ({ clip: { beats, frames }, at }: Playing) => (beats ? beats.filter((from) => at + TINY >= from).length - 1 : Math.floor(at * frames + TINY) % frames);
/** A gesture that plays once is shown at the middle of each of its steps: it begins and ends with hanging arms, which say nothing. */
const startOf = ({ beats, frames, loop }: PoseClip, step: number) => (beats ? beats[step]! : (step + (loop ? 0 : 0.5)) / frames);
