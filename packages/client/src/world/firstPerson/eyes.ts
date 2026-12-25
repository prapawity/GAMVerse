import { FPP_EYE_HEIGHT_M } from "../camera/constants";

// Where the eyes are.

export type Stance = "standing" | "sitting" | "lying" | "driving";

/** Heights above the root of a sitting figure and above the mattress. The figures are 1.5 m tall with eyes at 1 m; a little above that one sees over tables. */
const SITTING_M = 1.16, LYING_M = 0.42;
/** In a vehicle one looks out over its front. */
const OVER_VEHICLE_M = 0.3, DRIVING_MIN_M = 1.45, DRIVING_MAX_M = 3.2;
/** Nearer than this somebody else would be around the camera; the widest hairstyle reaches 0.35 m from the middle. */
const INSIDE_SOMEBODY_M = 0.55;
/** The own body is seen again from this far away. */
const OUT_OF_BODY_M = 1.1;

export function stanceOf({ driving, lying, seated }: { driving: boolean; lying: boolean; seated: boolean }): Stance {
  return driving ? "driving" : lying ? "lying" : seated ? "sitting" : "standing";
}

export function eyeHeightM(stance: Stance, vehicleHeightM = 0): number {
  if (stance === "driving") return Math.min(DRIVING_MAX_M, Math.max(DRIVING_MIN_M, vehicleHeightM + OVER_VEHICLE_M));
  return stance === "lying" ? LYING_M : stance === "sitting" ? SITTING_M : FPP_EYE_HEIGHT_M;
}

/** At a table one leans back a little, so that the keyboard and the own hands are in the picture. */
const SITTING_BACK_M = 0.3;
export const stepBackM = (stance: Stance): number => (stance === "sitting" ? SITTING_BACK_M : 0);

type Place = { x: number; y: number; z: number };
/** Somebody stands so near that one would look at the world from inside their head. */
export const insideSomebody = (eye: Place, feet: Place): boolean => Math.hypot(eye.x - feet.x, eye.z - feet.z) < INSIDE_SOMEBODY_M && Math.abs(eye.y - feet.y) < 3;
/** During the glide the own body is drawn until the camera reaches it, and again once the camera has left it. `beyondM` counts for eyes that had stepped back from a wall. */
export const inOwnHead = (camera: Place, eye: Place, beyondM = 0): boolean => Math.hypot(camera.x - eye.x, camera.y - eye.y, camera.z - eye.z) < OUT_OF_BODY_M + beyondM;
