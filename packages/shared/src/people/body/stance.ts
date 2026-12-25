import { combine, moved, type Placement, type Vec3 } from "../../figures/placement.js";
import type { PersonPose } from "../personPose.js";
import type { PersonBone } from "./cloth.js";
import { JOINTS } from "./measures.js";

// Seen from the side one arm would hide the front of the clothes, the leg and all but one shoe. So in those pictures
// hanging arms lie closer to the body and farther back, and the far foot stands ahead of the near one.

/** A palm below this height hangs beside the body. */
const HANGING_PALM = 14.5;
const ARM_CLOSER = 2, ARM_BACK = 1, FAR_FOOT_AHEAD = 2;
/** Legs that are turned alike stand or sit; others stride. */
const ALIKE_RAD = 0.05;

const shifted = (place: Placement, x: number, z: number): Placement => combine([1, 0, 0, 0, 1, 0, 0, 0, 1, x, 0, z], place);

/** @param viewer the side from which the picture is seen: 1 from +x, -1 from -x. */
export function sideStance(places: Record<PersonBone, Placement>, pose: PersonPose, viewer: 1 | -1): void {
  for (const [side, hand] of [[-1, "L"], [1, "R"]] as const) {
    const palm: Vec3 = [side * JOINTS.palm[0], JOINTS.palm[1], JOINTS.palm[2]];
    if (moved(places[`fore${hand}`], palm)[1] > HANGING_PALM) continue;
    for (const joint of [`arm${hand}`, `fore${hand}`] as const) places[joint] = shifted(places[joint], -side * ARM_CLOSER, -ARM_BACK);
  }
  if (Math.abs((pose.legL?.turn?.[0] ?? 0) - (pose.legR?.turn?.[0] ?? 0)) > ALIKE_RAD) return;
  const far = viewer > 0 ? "L" : "R";
  for (const joint of [`leg${far}`, `shin${far}`] as const) places[joint] = shifted(places[joint], 0, FAR_FOOT_AHEAD);
}
