import {
  BASKETBALL_HOOP_DISTANCE_M,
  BASKETBALL_CHARGE_MAX_MS,
  BASKETBALL_CHARGE_MIN_MS,
  BASKETBALL_TIMING_ASSIST_MS,
  basketballTargetChargeMs,
  activityLocalPosition,
} from "@gammyverse/shared";
export const SHOT_ELEVATION_RAD = Math.PI / 3;
export function basketballAim(
  player: { x: number; z: number; rotation: number },
  prop: { x: number; z: number; rotation: number },
  team: "blue" | "orange" | undefined,
) {
  const local = activityLocalPosition(player, prop),
    rel = player.rotation - prop.rotation;
  const facing = Math.atan2(Math.sin(rel), -Math.cos(rel));
  const hoopZ = team === "orange" ? BASKETBALL_HOOP_DISTANCE_M : -BASKETBALL_HOOP_DISTANCE_M;
  const toward = Math.atan2(-local.x, local.z - hoopZ);
  const assisted = !!team;
  const distanceM = Math.hypot(local.x, local.z - hoopZ),
    targetChargeMs = basketballTargetChargeMs(distanceM, SHOT_ELEVATION_RAD);
  return {
    yawRad: assisted ? toward : facing,
    elevationRad: SHOT_ELEVATION_RAD,
    assisted,
    distanceM,
    targetChargeFraction: targetChargeMs === undefined ? undefined : targetChargeMs / BASKETBALL_CHARGE_MAX_MS,
  };
}

export function shotMeter(targetFraction: number, elapsedMs: number) {
  const targetMs = targetFraction * BASKETBALL_CHARGE_MAX_MS;
  const earlyMs = Math.max(BASKETBALL_CHARGE_MIN_MS, targetMs - BASKETBALL_TIMING_ASSIST_MS);
  const lateMs = targetMs + BASKETBALL_TIMING_ASSIST_MS;
  const scaleMs = Math.max(BASKETBALL_CHARGE_MAX_MS, lateMs);
  return {
    start: earlyMs / scaleMs,
    end: lateMs / scaleMs,
    cursor: Math.max(0, Math.min(1, elapsedMs / scaleMs)),
    cue: elapsedMs < earlyMs ? "hold" : elapsedMs <= lateMs ? "release" : "late",
  };
}
