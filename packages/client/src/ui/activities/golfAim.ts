import { GOLF_MIN_POWER } from "@gammyverse/shared";

const FULL_CHARGE_MS = 2000;
const ASSIST_POWER = 0.06;
const TURN_STEP_RAD = Math.PI / 180;

export function puttMeter(heldMs: number, target: number) {
  const power = Math.max(GOLF_MIN_POWER, Math.min(1, heldMs / FULL_CHARGE_MS));
  const start = Math.max(0, target - ASSIST_POWER);
  const end = Math.min(1, target + ASSIST_POWER);
  const onTarget = power >= start && power <= end;
  return { power, start, end, onTarget, release: onTarget ? target : power };
}

export function puttDirection(ball: {x:number;z:number}, cup: {x:number;z:number}, steps: number) {
  const angle = Math.atan2(cup.x - ball.x, ball.z - cup.z) + steps * TURN_STEP_RAD;
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
