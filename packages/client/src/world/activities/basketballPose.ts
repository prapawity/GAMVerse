import { BASKETBALL_ACTION_DURATION_MS, BASKETBALL_BLOCK_JUMP_HEIGHT_M } from "@gammyverse/shared";
import { CATCH_DURATION_MS } from "./basketballPossession";

export type BasketballPoseAction = { kind: "dribble" | "charge" | "catch" | "pass" | "shoot" | "steal" | "block"; startedAtMs: number };
export const DRIBBLE_PERIOD_MS = 440;
const JUMP_HEIGHT_M = 0.44;
const BALL_LOW_M = 0.18, BALL_HIGH_M = 0.98, BALL_GATHER_M = 1.46;
export type BasketballPose = ReturnType<typeof basketballPose>;

/** A server-clock pose sampled by both the avatar's hand and its carried ball. */
export function basketballPose(action: BasketballPoseAction, nowMs: number) {
  const elapsedMs = Math.max(0, nowMs - action.startedAtMs);
  const kind = action.kind;
  const continuous = kind === "dribble" || kind === "charge";
  const durationMs = continuous ? 1 : kind === "catch" ? CATCH_DURATION_MS : BASKETBALL_ACTION_DURATION_MS[kind];
  const progress = continuous ? 0 : Math.min(1, elapsedMs / durationMs);
  const weight = continuous || kind === "catch" ? 1 : Math.min(1, (1 - progress) * 5);
  const catchBlend = kind === "catch" ? Math.max(0, Math.min(1, (CATCH_DURATION_MS - elapsedMs) / 140)) : 0;
  const dribbleMs = kind === "catch" ? nowMs : elapsedMs;
  const dribbleBounce = (1 - Math.cos(dribbleMs / DRIBBLE_PERIOD_MS * Math.PI * 2)) / 2;
  const bounce = catchBlend + (1 - catchBlend) * dribbleBounce;
  let armLeftRad = -0.3, armRightRad = -0.35 - bounce * 0.65;
  let foreLeftRad = -0.3, foreRightRad = -0.25;
  let crouchRad = 0, leanRad = 0.05, jumpM = 0;
  let ballY_M = BALL_LOW_M + bounce * (BALL_HIGH_M - BALL_LOW_M);
  if (action.kind === "catch") {
    armLeftRad += (-1.05 - armLeftRad) * catchBlend;
    armRightRad += (-1.05 - armRightRad) * catchBlend;
    foreLeftRad += (-1.2 - foreLeftRad) * catchBlend;
    foreRightRad += (-1.2 - foreRightRad) * catchBlend;
  } else if (action.kind === "charge") {
    const gather = Math.min(1, elapsedMs / 180);
    armLeftRad = armRightRad = -1.05;
    foreLeftRad = foreRightRad = -1.2;
    crouchRad = 0.35;
    ballY_M = BALL_HIGH_M + (BALL_GATHER_M - BALL_HIGH_M) * gather;
  } else if (action.kind === "shoot" || action.kind === "block") {
    jumpM = progress === 1 ? 0 : (action.kind === "block" ? BASKETBALL_BLOCK_JUMP_HEIGHT_M : JUMP_HEIGHT_M) * Math.sin(Math.PI * progress);
    const reach = Math.min(1, elapsedMs / 90);
    armLeftRad = -1.3 - reach * 1.25;
    armRightRad = -1.4 - reach * 1.3;
    foreLeftRad = -0.15;
    foreRightRad = action.kind === "shoot" ? -0.45 : -0.1;
    crouchRad = Math.max(0, progress - 0.7) * 0.8;
    leanRad = -0.05;
  } else if (action.kind === "pass") {
    const extend = Math.sin(Math.PI * progress);
    armLeftRad = armRightRad = -1 - extend * 0.5;
    foreLeftRad = foreRightRad = -0.9 * (1 - extend);
    leanRad = extend * 0.13;
  } else if (action.kind === "steal") {
    const reach = Math.sin(Math.PI * progress);
    armRightRad = -reach * 1.5;
    foreRightRad = -0.1;
    crouchRad = reach * 0.25;
    leanRad = reach * 0.3;
  }
  return { weight, armLeftRad, armRightRad, foreLeftRad, foreRightRad, crouchRad, leanRad, jumpM, ballY_M, bounce };
}
