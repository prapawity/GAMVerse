import type { JointPose, Vec3 } from "../figures/placement.js";

/**
 * A pose is a handful of joint angles. The 3D figure turns its bones by them and the 2D sprites are made from the same
 * figure in the same pose, so a gesture only has to be written once (poses/).
 */
export const PERSON_JOINTS = ["body", "head", "armL", "armR", "foreL", "foreR", "legL", "legR", "shinL", "shinR"] as const;
export type PersonJoint = (typeof PERSON_JOINTS)[number];
export type Hand = "L" | "R";
/** A hand is a small block until it has to say something: one stretched finger, a flat palm with a thumb, or a fist with the thumb up. */
export const HAND_SHAPES = ["finger", "palm", "thumb"] as const;
export type HandShape = (typeof HAND_SHAPES)[number];
export type Limbs = Partial<Record<PersonJoint, JointPose>> & {
  /** Turn of the thing in the hand as seen from the trunk; without it the thing stays upright. */
  held?: Vec3;
};
export type PersonPose = Limbs & {
  eyes?: "open" | "closed" | "happy" | "sad" | "wide" | "up";
  /** true: open to speak; "yawn": as wide as it goes; "frown": its corners pulled down. */
  mouth?: boolean | "yawn" | "frown";
  shapes?: Partial<Record<Hand, HandShape>>;
  /** Both palms pressed together before the chin. */
  pressed?: boolean;
  /** The hand that holds the thing: "R", at +x, unless the pose was mirrored. */
  hand?: Hand;
  /** The thing does its work in this moment: water flows, the camera flashes. */
  inUse?: boolean;
  /**
   * Pictures of the 2D map cheat, because they are small and seen from above: in all of them (`flat`), or in those from
   * the side (`side`), these limbs stand in for the ones above.
   */
  flat?: Limbs; side?: Limbs;
};

const other = (hand: Hand): Hand => (hand === "L" ? "R" : "L");
const mirroredJoint = (pose: JointPose | undefined): JointPose | undefined => pose && {
  ...(pose.turn && { turn: [pose.turn[0], -pose.turn[1], -pose.turn[2]] as const }), ...(pose.shift && { shift: [-pose.shift[0], pose.shift[1], pose.shift[2]] as const }),
};
const otherLimb = (joint: PersonJoint) => (joint.endsWith("L") ? `${joint.slice(0, -1)}R` : joint.endsWith("R") ? `${joint.slice(0, -1)}L` : joint) as PersonJoint;
function mirroredLimbs(limbs: Limbs): Limbs {
  const out: Limbs = {};
  for (const joint of PERSON_JOINTS) if (limbs[joint]) out[otherLimb(joint)] = mirroredJoint(limbs[joint]);
  if (limbs.held) out.held = [limbs.held[0], -limbs.held[1], -limbs.held[2]];
  return out;
}
/** Left and right exchanged: what the right hand did, the left one does. */
export function mirroredPose(pose: PersonPose): PersonPose {
  const { eyes, mouth, shapes, pressed, inUse, flat, side } = pose;
  return {
    ...mirroredLimbs(pose), eyes, mouth, pressed, inUse, hand: other(pose.hand ?? "R"),
    ...(shapes && { shapes: { ...(shapes.R && { L: shapes.R }), ...(shapes.L && { R: shapes.L }) } }), ...(flat && { flat: mirroredLimbs(flat) }), ...(side && { side: mirroredLimbs(side) }),
  };
}
/** Takes some limbs over from another pose, together with what pictures show in their place. */
export function takeLimbs(pose: PersonPose, from: PersonPose, names: readonly (keyof Limbs)[]): void {
  const copy = (to: Limbs, source: Limbs | undefined) => { for (const name of names) if (source?.[name]) Object.assign(to, { [name]: source[name] }); else delete to[name]; };
  copy(pose, from);
  for (const view of ["flat", "side"] as const) if (pose[view] || from[view]) copy(pose[view] = { ...pose[view] }, from[view]);
}
