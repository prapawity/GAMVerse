import { CAMPUS_WORLD, screenMovementToWorld, shortestAngleDelta, travelSpeedMps, type MovementInput } from "@gammyverse/shared";
import { MAP2D_SCREEN_YAW_RAD } from "../map2d/constants";
import { sideStep } from "../firstPerson/turning";
import { CALM_WALK_SHARE, stepWalk, type WalkPace } from "../firstPerson/walkPace";
import { advanceLockedTurn, lockedMovementInput, recentLockedRotation, type LockedTurnState } from "./lockedMovement";

export type HeldMovementFrame = {
  keys: ReadonlySet<string>;
  map2d: boolean;
  firstPerson: boolean;
  behindCharacter: boolean;
  cameraYawRad: number;
  playerRotationRad?: number;
  driving: boolean;
  nowMs: number;
  lockedTurn: LockedTurnState | null;
  /** The walk so far through one's own eyes, which starts and stops softly. */
  walk?: WalkPace | null;
};
export type HeldMovement = { input: MovementInput; lockedTurn: LockedTurnState | null; walk: WalkPace | null };
type HeldDirection = { right: -1 | 0 | 1; forward: number; sprint: boolean };

function axis(negative: boolean, positive: boolean): -1 | 0 | 1 {
  if (negative === positive) return 0;
  return positive ? 1 : -1;
}

function heldDirection(keys: ReadonlySet<string>): HeldDirection {
  const left = keys.has("KeyA") || keys.has("ArrowLeft");
  const right = keys.has("KeyD") || keys.has("ArrowRight");
  return {
    right: axis(left, right),
    forward: Number(keys.has("KeyW") || keys.has("ArrowUp")) - Number(keys.has("KeyS") || keys.has("ArrowDown")),
    sprint: keys.has("ShiftLeft") || keys.has("ShiftRight"),
  };
}

function lockedIntent(frame: HeldMovementFrame, direction: HeldDirection) {
  const rotationRad = frame.playerRotationRad ?? frame.cameraYawRad + Math.PI;
  const backwardHeld = direction.forward < 0;
  let turn = frame.lockedTurn;
  if (backwardHeld && !turn?.backwardHeld) {
    const headingRad = recentLockedRotation(turn, frame.nowMs) ?? rotationRad;
    turn = { rotationRad: shortestAngleDelta(0, headingRad + Math.PI), direction: 0, lastStepAtMs: frame.nowMs, backwardHeld };
  }
  const steppedTurn = advanceLockedTurn(turn, direction.right, rotationRad, frame.nowMs);
  const lockedTurn = steppedTurn ? { ...steppedTurn, backwardHeld } : null;
  const recentTurn = recentLockedRotation(lockedTurn, frame.nowMs);
  const moving = direction.right !== 0 || direction.forward !== 0 || recentTurn !== null;
  const input: MovementInput = moving
    ? lockedMovementInput(Math.abs(direction.forward), rotationRad, recentTurn, direction.sprint)
    : { x: 0, z: 0, sprint: false };
  return { input, lockedTurn };
}

export function resolveHeldMovement(frame: HeldMovementFrame): HeldMovement {
  const held = heldDirection(frame.keys), ownEyes = frame.firstPerson && !frame.map2d;
  // Through one's own eyes the left and right arrows turn the look (firstPerson/turning.ts); only A and D step aside.
  const direction = ownEyes ? { ...held, right: sideStep(frame.keys, frame.driving) } : held;
  if (!frame.map2d && frame.behindCharacter && !frame.firstPerson && !frame.driving) return { ...lockedIntent(frame, direction), walk: null };
  const yawRad = frame.map2d ? MAP2D_SCREEN_YAW_RAD : frame.cameraYawRad, onFoot = ownEyes && !frame.driving;
  const walk = onFoot ? stepWalk(frame.walk ?? null, direction, direction.sprint, frame.nowMs) : null, way = onFoot ? walk ?? { right: 0, forward: 0 } : direction;
  return {
    // On foot at eye level Shift gives the full walking speed, not twice of it.
    input: { ...screenMovementToWorld({ x: way.right, z: way.forward }, yawRad), sprint: direction.sprint && !onFoot, facingYaw: frame.firstPerson ? frame.cameraYawRad + Math.PI : undefined },
    lockedTurn: null, walk,
  };
}

/** The fastest that somebody on foot gets with these keys. At eye level Shift gives the full walking speed, see above. */
export function heldWalkSpeedMps(keys: ReadonlySet<string>, eyeLevel: boolean): number {
  const { sprint } = heldDirection(keys);
  return travelSpeedMps(CAMPUS_WORLD.movementSpeed, false, sprint && !eyeLevel) * (eyeLevel && !sprint ? CALM_WALK_SHARE : 1);
}
