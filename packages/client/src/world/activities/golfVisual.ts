import { GOLF_ACTION_DURATION_MS, GOLF_CUP_Z_M, type ActivitySnapshot, type RoomLayoutProp } from "@gammyverse/shared";
export type GolfAim = {
  propId: string;
  yawRad: number;
  power: number;
};
type Point = {
  x: number;
  y: number;
  z: number;
};
const GUIDE_LENGTH_MIN_M = 2, GUIDE_LENGTH_MAX_M = 5, GUIDE_HEIGHT_M = .05;
const EXTRAPOLATION_MAX_S = .075;
const GOLF_CAMERA_HEIGHT_M = 7, GOLF_CAMERA_BEHIND_M = 8, GOLF_CAMERA_FOV_DEG = 48;
const PORTRAIT_CAMERA_HEIGHT_M = 16, PORTRAIT_CAMERA_BEHIND_M = 13.5;
export const GOLF_SWING_DURATION_MS = GOLF_ACTION_DURATION_MS;
export function golfAimPoints(ball: Point, yawRad: number, power: number) {
  const lengthM = GUIDE_LENGTH_MIN_M + Math.max(0, Math.min(1, power)) * (GUIDE_LENGTH_MAX_M - GUIDE_LENGTH_MIN_M);
  return [ball, { x: ball.x + Math.sin(yawRad) * lengthM, y: ball.y + GUIDE_HEIGHT_M, z: ball.z - Math.cos(yawRad) * lengthM }];
}
export function golfDisplayPosition(ball: {
  position: Point;
  velocity: Point;
  atMs: number;
}, nowMs: number) {
  const seconds = Math.min(EXTRAPOLATION_MAX_S, Math.max(0, (nowMs - ball.atMs) / 1000));
  return { x: ball.position.x + ball.velocity.x * seconds, y: ball.position.y, z: ball.position.z + ball.velocity.z * seconds };
}
export function golfCameraPose(state: ActivitySnapshot, prop: RoomLayoutProp, id: string, aspect: number, groundY = 0, offsetX = 0, offsetZ = 0) {
  const ball = state.golf?.balls[id];
  if (!ball)
    return;
  const local = ball.position, rotation = prop.rotation, c = Math.cos(rotation), s = Math.sin(rotation);
  const portrait = aspect < .9;
  const behindM = portrait ? PORTRAIT_CAMERA_BEHIND_M : GOLF_CAMERA_BEHIND_M;
  const targetZ = portrait ? (local.z + GOLF_CUP_Z_M) / 2 + 2 : local.z - 2;
  const position = { x: prop.x + offsetX + c * local.x + s * (local.z + behindM), y: groundY + (portrait ? PORTRAIT_CAMERA_HEIGHT_M : GOLF_CAMERA_HEIGHT_M), z: prop.z + offsetZ - s * local.x + c * (local.z + behindM) };
  const lookAt = { x: prop.x + offsetX + c * local.x + s * targetZ, y: groundY, z: prop.z + offsetZ - s * local.x + c * targetZ };
  return { position, lookAt, fov: GOLF_CAMERA_FOV_DEG, yawRad: rotation };
}
