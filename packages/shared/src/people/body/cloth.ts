import type { JointPose } from "../../figures/placement.js";
import type { PersonJoint, PersonPose } from "../personPose.js";

/** Skirts, tails and capes follow from the pose of the body, so clips do not name their joints. */
export const CLOTH_JOINTS = ["hem", "cloak"] as const;
export type ClothJoint = (typeof CLOTH_JOINTS)[number];
export type PersonBone = PersonJoint | ClothJoint;
export const isCloth = (joint: PersonBone): joint is ClothJoint => joint === "hem" || joint === "cloak";

/** On a seat cloth is lifted by so many cubes, or it would hang below the shoes. */
const SEATED_LIFT = 4, SEATED_THIGH_RAD = -1;
/** How far a cape streams behind moving legs, as a share of their turn. */
const STREAM = 0.55, STREAM_MOST_RAD = 0.5;
/** Where cloth goes while the legs do what they do. */
export function clothPose(joint: ClothJoint, pose: PersonPose): JointPose | undefined {
  const bend = (name: PersonJoint) => pose[name]?.turn?.[0] ?? 0;
  if (bend("legL") < SEATED_THIGH_RAD && bend("legR") < SEATED_THIGH_RAD) return { shift: [0, SEATED_LIFT, 0] };
  if (joint === "hem") return undefined;
  const step = Math.max(...(["legL", "legR", "shinL", "shinR"] as const).map((name) => Math.abs(bend(name))));
  return step ? { turn: [Math.min(STREAM_MOST_RAD, step * STREAM), 0, 0] } : undefined;
}
