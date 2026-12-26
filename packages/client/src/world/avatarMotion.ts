import { avatarPoseBlend } from "./map2d/avatarPoseSmoother";

/** Keep hidden-avatar motion/audio bookkeeping current while its 3D root is deferred. */
export function advanceDeferredAvatarPosition(
  current: { x: number; z: number },
  target: { x: number; z: number },
  deltaS: number,
  local: boolean,
): boolean {
  const distance = Math.hypot(target.x - current.x, target.z - current.z);
  if (distance <= 0.008) {
    current.x = target.x;
    current.z = target.z;
    return false;
  }
  const blend = avatarPoseBlend(deltaS, local);
  current.x += (target.x - current.x) * blend;
  current.z += (target.z - current.z) * blend;
  return true;
}

export function jumpHasExpired(startedAtMs: number, nowMs: number, durationMs: number): boolean {
  return nowMs - startedAtMs >= durationMs;
}
