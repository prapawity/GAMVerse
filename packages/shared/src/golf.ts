import type { ActivityVector } from "./activities.js";
export const GOLF_WIDTH_M = 6,
  GOLF_DEPTH_M = 16;
export const GOLF_TEE_Z_M = 5.5,
  GOLF_CUP_Z_M = -5.5,
  GOLF_SURFACE_Y_M = 0.09;
export const GOLF_BALL_RADIUS_M = 0.09,
  GOLF_CUP_RADIUS_M = 0.3;
export const GOLF_CUP = { x: 0, z: GOLF_CUP_Z_M };
export const GOLF_MAX_PLAYERS = 4,
  GOLF_MAX_STROKES = 99;
export const GOLF_DECELERATION_MPS2 = 1.4,
  GOLF_MAX_SPEED_MPS = 8,
  GOLF_MIN_POWER = 0.05;
export const GOLF_PUTT_REACH_M = 2.4,
  GOLF_ACTION_DURATION_MS = 650,
  GOLF_SNAPSHOT_INTERVAL_MS = 100;
const STOP_SPEED_MPS = 0.04,
  CUP_MAX_SPEED_MPS = 3.5,
  RAIL_BOUNCE_RATIO = 0.65;
const RAIL_INSET_M = 0.2,
  MAX_STEP_S = 0.01,
  MAX_TICK_S = 0.25;
export type GolfBall = {
  position: ActivityVector;
  velocity: ActivityVector;
  strokes: number;
  holed: boolean;
  atMs: number;
  lastPuttAtMs?: number;
};
export type GolfState = { balls: Record<string, GolfBall> };
export const insideGolfCourse = (p: { x: number; z: number }, marginM = 0) =>
  Math.abs(p.x) <= GOLF_WIDTH_M / 2 + marginM &&
  Math.abs(p.z) <= GOLF_DEPTH_M / 2 + marginM;
export const golfMoving = (ball: GolfBall) =>
  Math.hypot(ball.velocity.x, ball.velocity.z) > STOP_SPEED_MPS;
export const golfSuggestedPower = (distanceM: number) =>
  Math.min(
    1,
    Math.max(
      GOLF_MIN_POWER,
      Math.sqrt(2 * GOLF_DECELERATION_MPS2 * Math.max(0, distanceM)) /
        GOLF_MAX_SPEED_MPS,
    ),
  );
export function createGolfBall(nowMs: number): GolfBall {
  return {
    position: { x: 0, y: GOLF_SURFACE_Y_M, z: GOLF_TEE_Z_M },
    velocity: { x: 0, y: 0, z: 0 },
    strokes: 0,
    holed: false,
    atMs: nowMs,
  };
}
export function golfCanPutt(ball: GolfBall, person: { x: number; z: number }) {
  return (
    !ball.holed &&
    ball.strokes < GOLF_MAX_STROKES &&
    !golfMoving(ball) &&
    insideGolfCourse(person) &&
    Math.hypot(person.x - ball.position.x, person.z - ball.position.z) <=
      GOLF_PUTT_REACH_M
  );
}
export function golfPutt(
  ball: GolfBall,
  person: { x: number; z: number },
  yawRad: number,
  power: number,
  nowMs: number,
) {
  if (
    !golfCanPutt(ball, person) ||
    !Number.isFinite(yawRad) ||
    Math.abs(yawRad) > Math.PI ||
    !Number.isFinite(power) ||
    power < 0 ||
    power > 1
  )
    return false;
  const speed = Math.max(GOLF_MIN_POWER, power) * GOLF_MAX_SPEED_MPS;
  ball.velocity = {
    x: Math.sin(yawRad) * speed,
    y: 0,
    z: -Math.cos(yawRad) * speed,
  };
  ball.atMs = ball.lastPuttAtMs = nowMs;
  ball.strokes++;
  return true;
}
export function stepGolf(game: GolfState, nowMs: number): boolean {
  let changed = false;
  for (const ball of Object.values(game.balls)) {
    if (ball.holed || !golfMoving(ball)) {
      ball.atMs = Math.max(ball.atMs, nowMs);
      continue;
    }
    changed = true;
    let remaining = Math.min(
      MAX_TICK_S,
      Math.max(0, (nowMs - ball.atMs) / 1000),
    );
    ball.atMs = Math.max(ball.atMs, nowMs);
    while (remaining > 0) {
      const dt = Math.min(remaining, MAX_STEP_S);
      remaining -= dt;
      const speed = Math.hypot(ball.velocity.x, ball.velocity.z),
        next = Math.max(0, speed - GOLF_DECELERATION_MPS2 * dt);
      const ratio = speed > 0 ? next / speed : 0;
      ball.position.x += (ball.velocity.x * dt * (1 + ratio)) / 2;
      ball.position.z += (ball.velocity.z * dt * (1 + ratio)) / 2;
      ball.velocity.x *= ratio;
      ball.velocity.z *= ratio;
      for (const [axis, half] of [
        ["x", GOLF_WIDTH_M / 2],
        ["z", GOLF_DEPTH_M / 2],
      ] as const) {
        const limit = half - RAIL_INSET_M - GOLF_BALL_RADIUS_M;
        if (Math.abs(ball.position[axis]) > limit) {
          ball.position[axis] = Math.sign(ball.position[axis]) * limit;
          ball.velocity[axis] *= -RAIL_BOUNCE_RATIO;
        }
      }
      if (
        Math.hypot(
          ball.position.x - GOLF_CUP.x,
          ball.position.z - GOLF_CUP.z,
        ) <= GOLF_CUP_RADIUS_M &&
        next <= CUP_MAX_SPEED_MPS
      ) {
        ball.holed = true;
        ball.position = {
          ...GOLF_CUP,
          y: GOLF_SURFACE_Y_M - GOLF_BALL_RADIUS_M,
        };
        ball.velocity = { x: 0, y: 0, z: 0 };
        break;
      }
      if (!golfMoving(ball)) {
        ball.velocity = { x: 0, y: 0, z: 0 };
        break;
      }
    }
  }
  return changed;
}
