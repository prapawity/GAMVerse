import { shortestAngleDelta } from "@gammyverse/shared";

// How the view through one's own eyes moves. Everything here is calm on purpose: many people get dizzy from a world
// that turns fast, tips over or bounces. There is no head bob and no roll at all.

/** Turning with the arrow keys: a quarter turn takes a little more than a second. */
export const KEY_TURN_RAD_PER_S = 1.25;
/** Time in which a turn with the keys gets going and comes to rest. */
export const KEY_TURN_EASE_S = 0.14;
/** Turning by dragging: 100 pixels are 23 degrees. */
export const DRAG_TURN_RAD_PER_PX = 0.004;
/** The change between the views is a short glide. */
export const VIEW_GLIDE_S = 0.5;
/** Steps and slopes lift the eyes with this delay instead of a jolt. */
export const EYE_LEVEL_EASE_S = 0.12;
/** A longer step than this is a new place (a teleport, a chair), not a stair. */
const EYE_LEVEL_JUMP_M = 1.2;
/** The view turns towards the table when one sits down. */
const SEAT_TURN_EASE_S = 0.16, SEAT_TURN_DONE_RAD = 0.01;

const easeShare = (deltaS: number, easeS: number) => 1 - Math.exp(-Math.max(0, deltaS) / easeS);

/** Speed of a turn with the keys, in radians per second, on its way to what the keys ask for (-1 left, 1 right). */
export function easeKeyTurn(speedRadPerS: number, direction: -1 | 0 | 1, deltaS: number, reduceMotion = false): number {
  const wanted = direction * KEY_TURN_RAD_PER_S;
  if (reduceMotion) return wanted;
  const next = speedRadPerS + (wanted - speedRadPerS) * easeShare(deltaS, KEY_TURN_EASE_S);
  return direction === 0 && Math.abs(next) < 0.01 ? 0 : next;
}

/** Height of the eyes on their way to a new level. */
export function easeEyeLevel(levelM: number | null, targetM: number, deltaS: number): number {
  if (levelM === null || Math.abs(targetM - levelM) > EYE_LEVEL_JUMP_M) return targetM;
  return levelM + (targetM - levelM) * easeShare(deltaS, EYE_LEVEL_EASE_S);
}

/** The view never turns faster than this by itself. */
export const OWN_TURN_RAD_PER_S = 1.9;
/** One step of a turn that the view makes by itself: towards the table, or into the way of a walk. `done` once there. */
export function easeTurnTo(yawRad: number, targetRad: number, deltaS: number, reduceMotion = false, fastestRadPerS = OWN_TURN_RAD_PER_S): { yawRad: number; done: boolean } {
  const left = shortestAngleDelta(yawRad, targetRad);
  if (reduceMotion || Math.abs(left) < SEAT_TURN_DONE_RAD) return { yawRad: yawRad + left, done: true };
  const most = fastestRadPerS * Math.max(0, deltaS), step = left * easeShare(deltaS, SEAT_TURN_EASE_S);
  return { yawRad: yawRad + Math.min(most, Math.max(-most, step)), done: false };
}
