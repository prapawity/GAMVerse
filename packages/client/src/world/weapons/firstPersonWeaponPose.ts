import type { WeaponAction } from "@gammyverse/shared";

const MELEE_SWING_MS = 350;
const SHOT_RECOIL_MS = 110;
const MELEE_REST_PITCH_RAD = 1.05;

/** Camera-space weapon transform; melee rotates around the hand, not the centre of the screen. */
export function firstPersonWeaponPose(kind: WeaponAction, remainingMs: number) {
  const melee = kind === "blade" || kind === "staff";
  const durationMs = melee ? MELEE_SWING_MS : SHOT_RECOIL_MS;
  const progress = Math.max(0, Math.min(1, remainingMs / durationMs));
  const swing = Math.sin(progress * Math.PI);
  return {
    position: { x: melee ? 0.27 - swing * 0.14 : 0.27, y: melee ? -0.39 : -0.25, z: melee ? -0.7 - swing * 0.26 : -0.76 + progress * 0.075 },
    rotation: { x: melee ? -swing * 0.95 : 0, y: melee ? -swing * 0.15 : 0, z: melee ? swing * (kind === "staff" ? 0.55 : -0.45) : 0 },
    model: { x: 0, y: melee ? 0.16 : 0, z: melee ? -0.04 : 0, pitch: melee ? MELEE_REST_PITCH_RAD : 0, yaw: melee ? 0 : Math.PI },
    durationMs,
  };
}
