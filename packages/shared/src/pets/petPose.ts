import type { JointPose } from "../figures/placement.js";

/** Joints of all body plans; every plan uses the ones it needs. Arms are also wings, side fins and claws. */
export const PET_JOINTS = ["body", "head", "tail", "armL", "armR", "legFL", "legFR", "legBL", "legBR", "ring1", "ring2", "ring3"] as const;
export type PetJoint = (typeof PET_JOINTS)[number];
/** Shown only in some poses, over the open eyes and the closed mouth. */
export type PetEyes = "open" | "closed" | "happy";
export type PetPose = Partial<Record<PetJoint, JointPose>> & { eyes?: PetEyes; mouth?: boolean };
