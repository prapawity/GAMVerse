import { FPP_FOV_DEG } from "../camera/constants";

// Bringing the picture nearer in two calm steps, to read a sign or see a face.

/** Field of view up and down for each step; the first is the normal look. */
export const LOOK_ZOOM_FOV_DEG = [FPP_FOV_DEG, 48, 38] as const;
/** Time in which the picture comes nearer. */
export const LOOK_ZOOM_EASE_S = 0.16;
const DONE_DEG = 0.02;

/** A telephone held upright shows at least this much from side to side; otherwise one head would fill it. */
const LEAST_ACROSS_DEG = 44, MOST_UPRIGHT_DEG = 78, HALF_RAD = Math.PI / 360;
/** The field of view up and down for a picture of this shape. */
export function fovForShape(fovDeg: number, aspect: number): number {
  const across = (LEAST_ACROSS_DEG * fovDeg) / FPP_FOV_DEG, needed = Math.atan(Math.tan(across * HALF_RAD) / Math.max(0.2, aspect)) / HALF_RAD;
  return Math.min(Math.max(fovDeg, needed), Math.max(fovDeg, (MOST_UPRIGHT_DEG * fovDeg) / FPP_FOV_DEG));
}

export function nextLookZoom(step: number, direction: -1 | 1): number {
  return Math.min(LOOK_ZOOM_FOV_DEG.length - 1, Math.max(0, step + direction));
}

export function easeLookFov(fovDeg: number | null, step: number, deltaS: number, reduceMotion = false): number {
  const wanted = LOOK_ZOOM_FOV_DEG[step] ?? LOOK_ZOOM_FOV_DEG[0];
  if (fovDeg === null || reduceMotion || Math.abs(wanted - fovDeg) < DONE_DEG) return wanted;
  return fovDeg + (wanted - fovDeg) * (1 - Math.exp(-Math.max(0, deltaS) / LOOK_ZOOM_EASE_S));
}
