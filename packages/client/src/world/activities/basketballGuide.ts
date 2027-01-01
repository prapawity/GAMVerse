import { BASKETBALL_GRAVITY_MPS2, basketballTargetChargeMs, basketballChargeSpeedMps } from "@gammyverse/shared";

const RELEASE_HEIGHT_M = 1.8;
const SHOT_ELEVATION_RAD = Math.PI / 3;
const GUIDE_DOT_COUNT = 14;

/** Samples the assisted shot so its high arc and attacking hoop are visible before release. */
export function basketballGuidePoints(from: { x: number; z: number }, hoopZ: number, yawRad: number) {
  const distanceM = Math.hypot(from.x, hoopZ - from.z);
  const chargeMs = basketballTargetChargeMs(distanceM, SHOT_ELEVATION_RAD);
  if (chargeMs === undefined) return [];
  const speedMps = basketballChargeSpeedMps(chargeMs);
  const horizontalMps = Math.cos(SHOT_ELEVATION_RAD) * speedMps;
  const durationS = distanceM / horizontalMps;
  return Array.from({ length: GUIDE_DOT_COUNT }, (_, i) => {
    const seconds = durationS * (i + 1) / GUIDE_DOT_COUNT;
    return { x: from.x + Math.sin(yawRad) * horizontalMps * seconds,
      y: RELEASE_HEIGHT_M + Math.sin(SHOT_ELEVATION_RAD) * speedMps * seconds - BASKETBALL_GRAVITY_MPS2 * seconds * seconds / 2,
      z: from.z - Math.cos(yawRad) * horizontalMps * seconds };
  });
}
