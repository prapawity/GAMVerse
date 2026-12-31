import { advanceHorseStride } from "../mounts/horseGait";
import { AVATAR_DANCE_DURATION_S } from "../avatarDance";
import type { PersonActivity } from "@gammyverse/shared";
import type { AvatarPose } from "./avatarPoseSmoother";
import type { CreatureFrame } from "./creatureFrames";

export type Map2dAvatarMotion = "idle" | "walking" | "riding" | "seated" | "lying";
export type Map2dAvatarVisual = { motion: Map2dAvatarMotion; stridePhaseRad: number; danceElapsedS?: number };
export type Map2dPlayer = AvatarPose & {
  displayName: string;
  isMaintainer?: boolean;
  username: string;
  status?: string;
  handRaised?: boolean;
  characterId?: string;
  petId?: string;
  sittingPropId?: string; ridingHorse?: boolean;
  dancing?: boolean;
  gestureStill?: boolean;
  manualMoving?: boolean;
  /** Display-only height above the floor for seated and lying sprite placement. */
  renderElevationM?: number;
  vehicleId?: string;
  creatureFrame?: CreatureFrame;
  vehiclePropId?: string;
  vehiclePropX?: number;
  vehiclePropZ?: number;
  vehiclePropRotation?: number;
  visual?: Map2dAvatarVisual;
} & Pick<PersonActivity, "talking" | "gesture" | "thing">;
export type Map2dRenderedPlayer = Map2dPlayer & { visual: Map2dAvatarVisual };
export type Map2dAvatarStep = {
  previousX: number; previousZ: number; x: number; z: number;
  deltaS: number; sittingPropId?: string; ridingHorse?: boolean; dancing?: boolean; manualMoving?: boolean;
};
const WALK_MIN_SPEED_M_PER_S = 0.03;
const WALK_STRIDE_LENGTH_M = 1.6;
const WALK_MAX_CYCLES_PER_S = 1.5;
const FULL_CIRCLE_RAD = Math.PI * 2;

export function createMap2dAvatarVisual(sittingPropId?: string, ridingHorse = false): Map2dAvatarVisual {
  return { motion: sittingPropId ? "seated" : ridingHorse ? "riding" : "idle", stridePhaseRad: 0 };
}
/** Distance-driven gait never changes the authoritative pose or schedules idle redraws. */
export function advanceMap2dAvatarVisual(visual: Map2dAvatarVisual, step: Map2dAvatarStep): boolean {
  const distanceM = Math.hypot(step.x - step.previousX, step.z - step.previousZ);
  const walking = step.manualMoving !== false && step.deltaS > 0 && distanceM / step.deltaS > WALK_MIN_SPEED_M_PER_S;
  const motion = step.sittingPropId ? "seated" : step.ridingHorse ? "riding" : standingMotion(walking);
  const stridePhaseRad = motion === "riding" ? advanceHorseStride(visual.stridePhaseRad / FULL_CIRCLE_RAD, distanceM, step.deltaS) * FULL_CIRCLE_RAD : motion === "walking"
    ? (visual.stridePhaseRad + Math.min(distanceM / WALK_STRIDE_LENGTH_M, step.deltaS * WALK_MAX_CYCLES_PER_S) * FULL_CIRCLE_RAD) % FULL_CIRCLE_RAD : 0;
  const danceElapsedS = motion === "idle" && step.dancing
    ? visual.danceElapsedS === undefined ? 0 : (visual.danceElapsedS + step.deltaS) % (AVATAR_DANCE_DURATION_S * 3)
    : undefined;
  const changed = visual.motion !== motion || visual.stridePhaseRad !== stridePhaseRad ||
    (visual.danceElapsedS === undefined) !== (danceElapsedS === undefined);
  if (danceElapsedS !== undefined) visual.danceElapsedS = danceElapsedS;
  else if (visual.danceElapsedS !== undefined) delete visual.danceElapsedS;
  visual.motion = motion;
  visual.stridePhaseRad = stridePhaseRad;
  return changed;
}

function standingMotion(walking: boolean): Map2dAvatarMotion {
  return walking ? "walking" : "idle";
}
