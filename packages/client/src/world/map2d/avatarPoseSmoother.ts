import { lerpAngle } from "@gammyverse/shared";
export type AvatarPose = { x: number; z: number; rotation: number };
const AVATAR_LOCAL_RESPONSIVENESS_RATIO = 0.38;
const AVATAR_REMOTE_RESPONSIVENESS_RATIO = 0.16;
const AVATAR_STOP_LOW_FPS_FRAME_S = 0.05;
const AVATAR_STOP_LOW_FPS_MIN_BLEND_RATIO = 0.96;
const AVATAR_REFERENCE_FRAMERATE_HZ = 60;
const AVATAR_SETTLED_POSITION_M = 0.001;
const AVATAR_SETTLED_ANGLE_RAD = 0.001;
export function avatarPoseBlend(
  deltaS: number,
  local: boolean,
  stopped = false,
): number {
  const blend =
    1 -
    Math.pow(
      1 -
        (local
          ? AVATAR_LOCAL_RESPONSIVENESS_RATIO
          : AVATAR_REMOTE_RESPONSIVENESS_RATIO),
      Math.max(0, deltaS) * AVATAR_REFERENCE_FRAMERATE_HZ,
    );
  return local && stopped ? stoppedPositionBlend(blend, deltaS) : blend;
}
/** At normal frame rates use gentle walking easing; capped low-FPS frames must finish before stop metadata expires. */
function stoppedPositionBlend(blend: number, deltaS: number): number {
  const minimum =
    (Math.max(0, deltaS) / AVATAR_STOP_LOW_FPS_FRAME_S) *
    AVATAR_STOP_LOW_FPS_MIN_BLEND_RATIO;
  return Math.max(blend, Math.min(1, minimum));
}
export function smoothAvatarPose(
  current: AvatarPose,
  target: AvatarPose & { manualMoving?: boolean },
  deltaS: number,
  local: boolean,
  output: AvatarPose = { x: 0, z: 0, rotation: 0 },
): AvatarPose {
  const blend = avatarPoseBlend(deltaS, local);
  const positionBlend =
    local && target.manualMoving === false
      ? stoppedPositionBlend(blend, deltaS)
      : blend;
  output.x = current.x + (target.x - current.x) * positionBlend;
  output.z = current.z + (target.z - current.z) * positionBlend;
  output.rotation = lerpAngle(current.rotation, target.rotation, blend);
  return output;
}
export function isPoseSettled(
  current: AvatarPose,
  target: AvatarPose,
): boolean {
  return (
    Math.hypot(current.x - target.x, current.z - target.z) <=
      AVATAR_SETTLED_POSITION_M &&
    Math.abs(
      Math.atan2(
        Math.sin(current.rotation - target.rotation),
        Math.cos(current.rotation - target.rotation),
      ),
    ) <= AVATAR_SETTLED_ANGLE_RAD
  );
}
