import { PINGPONG_GRAVITY_MPS2, PINGPONG_TABLE_HEIGHT_M, PINGPONG_TABLE_WIDTH_M, PINGPONG_TABLE_DEPTH_M } from "@gammyverse/shared";

const EXTRAPOLATION_MAX_S = 0.075;
const BOUNCE_GUIDE_LIFT_M = 0.025;
type Ball = { position: { x: number; y: number; z: number }; velocity: { x: number; y: number; z: number }; atMs: number };

/** Extrapolation ends at the table until the server reports the next bounce. */
export function pingpongDisplayPosition(ball: Ball, nowMs: number) {
  const dt = Math.min(EXTRAPOLATION_MAX_S, Math.max(0, (nowMs - ball.atMs) / 1000));
  const x = ball.position.x + ball.velocity.x * dt, z = ball.position.z + ball.velocity.z * dt;
  const overTable = Math.abs(x) <= PINGPONG_TABLE_WIDTH_M / 2 && Math.abs(z) <= PINGPONG_TABLE_DEPTH_M / 2;
  return { x, z, y: Math.max(overTable ? PINGPONG_TABLE_HEIGHT_M : 0, ball.position.y + ball.velocity.y * dt - PINGPONG_GRAVITY_MPS2 * dt * dt / 2) };
}

/** A visual prediction only. Scoring and all bounces remain server owned. */
export function pingpongBouncePosition(ball: Ball) {
  const height = ball.position.y - PINGPONG_TABLE_HEIGHT_M, vy = ball.velocity.y;
  const discriminant = vy * vy + 2 * PINGPONG_GRAVITY_MPS2 * height;
  if (discriminant < 0) return;
  const dt = (vy + Math.sqrt(discriminant)) / PINGPONG_GRAVITY_MPS2;
  const x = ball.position.x + ball.velocity.x * dt, z = ball.position.z + ball.velocity.z * dt;
  if (dt < 0 || Math.abs(x) > PINGPONG_TABLE_WIDTH_M / 2 || Math.abs(z) > PINGPONG_TABLE_DEPTH_M / 2) return;
  return { x, y: PINGPONG_TABLE_HEIGHT_M + BOUNCE_GUIDE_LIFT_M, z };
}
