import type { JointPose, PersonMoment, PersonPose } from "@gammyverse/shared";
import { HORSE_GRID_UNITS_PER_M, HORSE_HIP_M, HORSE_LEGS, HORSE_LOWER_LEG_M, HORSE_MAX_CYCLES_PER_S, HORSE_STRIDE_M, HORSE_UPPER_LEG_M, type HorseJoint } from "./horseFigure";
const FULL_RAD = Math.PI * 2, STANCE_SHARE = .6, HOOF_GROUND_M = .08, HOOF_REACH_M = .22, HOOF_CLEARANCE_M = .24;
const clamp = (value: number) => Math.max(-1, Math.min(1, value));
export const horseBounceM = (phase: number, moving = true): number => moving ? (1 - Math.cos(phase * FULL_RAD)) * .025 : 0;
export const advanceHorseStride = (phase: number, distanceM: number, deltaS: number) => (phase + Math.min(Math.max(0, distanceM) / HORSE_STRIDE_M, Math.max(0, deltaS) * HORSE_MAX_CYCLES_PER_S)) % 1;
/** Two-bone IK holds each hoof on the ground during stance. Fore knees and rear hocks fold in opposite directions. */
export function horseLegPose(cycle: number, bounceM: number, rear: boolean): { hip: number; knee: number; footY: number } {
  const stance = cycle < STANCE_SHARE, part = stance ? cycle / STANCE_SHARE : (cycle - STANCE_SHARE) / (1 - STANCE_SHARE);
  const forward = stance ? HOOF_REACH_M * (1 - 2 * part) : -HOOF_REACH_M * Math.cos(part * Math.PI);
  const footY = HOOF_GROUND_M + (stance ? 0 : Math.sin(part * Math.PI) * HOOF_CLEARANCE_M);
  const down = HORSE_HIP_M + bounceM - footY, length = Math.min(HORSE_UPPER_LEG_M + HORSE_LOWER_LEG_M - .001, Math.hypot(down, forward));
  const sign = rear ? -1 : 1, knee = sign * (Math.PI - Math.acos(clamp((HORSE_UPPER_LEG_M ** 2 + HORSE_LOWER_LEG_M ** 2 - length ** 2) / (2 * HORSE_UPPER_LEG_M * HORSE_LOWER_LEG_M))));
  const hip = Math.atan2(-forward, down) - sign * Math.acos(clamp((HORSE_UPPER_LEG_M ** 2 + length ** 2 - HORSE_LOWER_LEG_M ** 2) / (2 * HORSE_UPPER_LEG_M * length)));
  return { hip, knee, footY };
}
export function horsePose(phase: number, moving: boolean): Partial<Record<HorseJoint, JointPose>> {
  const bounce = horseBounceM(phase, moving), pose = { body: { shift: [0, bounce * HORSE_GRID_UNITS_PER_M, 0] }, neck: { turn: [moving ? Math.sin(phase * FULL_RAD) * .035 : 0, 0, 0] }, head: { turn: [moving ? -Math.sin(phase * FULL_RAD) * .025 : 0, 0, 0] }, tail: { turn: [moving ? .12 : 0, Math.sin(phase * FULL_RAD) * (moving ? .16 : 0), 0] } } as Partial<Record<HorseJoint, JointPose>>;
  HORSE_LEGS.forEach((leg, index) => {
    const cycle = moving ? (phase + [.52, .64, 0, .12][index]!) % 1 : .3, angles = horseLegPose(cycle, bounce, leg.startsWith("rear"));
    pose[leg] = { turn: [angles.hip, 0, 0] }; pose[(leg + "Lower") as HorseJoint] = { turn: [angles.knee, 0, 0] };
  });
  return pose;
}
export function horseRiderPose(phase: number): PersonPose {
  const lean = .07 + Math.sin(phase * FULL_RAD) * .025;
  return { body: { shift: [0, -6, 0], turn: [lean, 0, 0] }, head: { turn: [-lean, 0, 0] }, legL: { turn: [-.4, .15, -.65] }, legR: { turn: [-.4, -.15, .65] }, shinL: { turn: [.72, 0, 0] }, shinR: { turn: [.72, 0, 0] }, armL: { turn: [-.6, 0, -.15] }, armR: { turn: [-.6, 0, .15] }, foreL: { turn: [-.55, 0, 0] }, foreR: { turn: [-.55, 0, 0] } };
}
const RIDER_CLIP: PersonMoment["clip"] = { id: "horse-rider", lengthS: 1, loop: true, upper: false, frames: 8, arms: ["L", "R"], sample: horseRiderPose };
export const horseRiderMoment = (moment: PersonMoment, phase: number): PersonMoment => ({ ...moment, clip: RIDER_CLIP, at: phase });
