import { BADMINTON_GRAVITY_MPS2 } from "@gammyverse/shared";
const EXTRAPOLATION_MAX_S = 0.1;
const GRAVITY_MPS2 = BADMINTON_GRAVITY_MPS2;
type Shuttle = { position: { x: number; y: number; z: number }; velocity: { x: number; y: number; z: number }; atMs: number };
/** The unobstructed floor intercept; the server still decides net faults and points. */
export function shuttleLandingPosition(shuttle: Shuttle) {
  const vy = shuttle.velocity.y, heightM = Math.max(0, shuttle.position.y - 0.06);
  const seconds = (vy + Math.sqrt(vy * vy + 2 * GRAVITY_MPS2 * heightM)) / GRAVITY_MPS2;
  return { x: shuttle.position.x + shuttle.velocity.x * seconds, y: 0.09, z: shuttle.position.z + shuttle.velocity.z * seconds };
}
export function shuttleDisplayPosition(shuttle: Shuttle, nowMs: number) {
  const seconds = Math.min(EXTRAPOLATION_MAX_S, Math.max(0, (nowMs - shuttle.atMs) / 1000));
  return { x: shuttle.position.x + shuttle.velocity.x * seconds,
    y: Math.max(0.06, shuttle.position.y + shuttle.velocity.y * seconds - GRAVITY_MPS2 * seconds * seconds / 2),
    z: shuttle.position.z + shuttle.velocity.z * seconds };
}
