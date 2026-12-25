import type { JointPose, Vec3 } from "../figures/placement.js";

/**
 * A pose is a handful of joint angles. The 3D figure turns its bones by them and the 2D sprites are made from the same
 * figure in the same pose, so a gesture only has to be written once (poses/).
 */
export const PERSON_JOINTS = ["body", "head", "armL", "armR", "foreL", "foreR", "legL", "legR", "shinL", "shinR"] as const;
export type PersonJoint = (typeof PERSON_JOINTS)[number];
export type Hand = "L" | "R";
export type PersonPose = Partial<Record<PersonJoint, JointPose>> & {
  eyes?: "open" | "closed" | "happy" | "sad" | "wide"; mouth?: boolean;
  /** The hand with a stretched finger: it points, or shows a thumb. */
  finger?: Hand;
  /** Turn of the thing in the hand as seen from the trunk; without it the thing stays upright. */
  held?: Vec3;
  /** The hand that holds the thing: "R", at +x, unless the pose was mirrored. */
  hand?: Hand;
  /** In a picture from the side the right hand is the one away from the viewer: raised before the body it would seem to hang. */
  farHand?: boolean;
  /** The thing does its work in this moment: water flows, the camera flashes. */
  inUse?: boolean;
};

const other = (hand: Hand): Hand => (hand === "L" ? "R" : "L");
const mirroredJoint = (pose: JointPose | undefined): JointPose | undefined => pose && {
  ...(pose.turn && { turn: [pose.turn[0], -pose.turn[1], -pose.turn[2]] as const }), ...(pose.shift && { shift: [-pose.shift[0], pose.shift[1], pose.shift[2]] as const }),
};
/** Left and right exchanged: what the right hand did, the left one does. */
export function mirroredPose(pose: PersonPose): PersonPose {
  const out: PersonPose = { ...pose, hand: other(pose.hand ?? "R") };
  for (const joint of PERSON_JOINTS) {
    const from = (joint.endsWith("L") ? `${joint.slice(0, -1)}R` : joint.endsWith("R") ? `${joint.slice(0, -1)}L` : joint) as PersonJoint;
    out[joint] = mirroredJoint(pose[from]);
  }
  if (pose.held) out.held = [pose.held[0], -pose.held[1], -pose.held[2]];
  if (pose.finger) out.finger = other(pose.finger);
  return out;
}
