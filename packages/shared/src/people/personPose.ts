import type { JointPose, Vec3 } from "../figures/placement.js";

/**
 * A pose is a handful of joint angles. The 3D figure turns its bones by them and the 2D sprites are made from the same
 * figure in the same pose, so a gesture only has to be written once (personPoses.ts).
 */
export const PERSON_JOINTS = ["body", "head", "armL", "armR", "foreL", "foreR", "legL", "legR", "shinL", "shinR"] as const;
export type PersonJoint = (typeof PERSON_JOINTS)[number];
export type PersonPose = Partial<Record<PersonJoint, JointPose>> & {
  eyes?: "open" | "closed" | "happy"; mouth?: boolean;
  /** Turn of the thing in the right hand as seen from the trunk; without it the thing stays upright. */
  held?: Vec3;
};
