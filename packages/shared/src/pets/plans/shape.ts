import type { FigurePart, Skeleton } from "../../figures/figure.js";
import type { PetJoint } from "../petPose.js";

/** A pet ready to be posed, and the measures its clips need. */
export type PetShape = {
  skeleton: Skeleton<string>;
  parts: FigurePart<PetJoint>[];
  /** Height of the body over the floor: the length of its legs, or how high it floats. */
  up: number;
  /** From the hips to the shoulders. */
  reach: number;
};
