import type { PlayerState, Position } from "@gammyverse/shared";
const COINCIDENT_DISTANCE_M = 0.01;
const MIN_FOLLOW_DISTANCE_M = 1.35;
const FOLLOW_WALKING_RADIUS_M = 0.45;
const FOLLOW_VEHICLE_RADIUS_M = 0.85;

export function followApproachPoint(followerSessionId: string, follower: PlayerState, target: PlayerState, playerRadiusM: number): Position {
  let dx = follower.x - target.x;
  let dz = follower.z - target.z;
  let distance = Math.hypot(dx, dz);
  if (distance < COINCIDENT_DISTANCE_M) {
    let seed = 0;
    for (const character of followerSessionId) seed = (seed * 31 + character.charCodeAt(0)) | 0;
    const angle = (Math.abs(seed) % 6283) / 1000;
    dx = Math.cos(angle);
    dz = Math.sin(angle);
    distance = 1;
  }
  const followDistance = Math.max(
    MIN_FOLLOW_DISTANCE_M,
    (follower.vehicleId ? FOLLOW_VEHICLE_RADIUS_M : FOLLOW_WALKING_RADIUS_M) + playerRadiusM,
  );
  return { x: target.x + (dx / distance) * followDistance, z: target.z + (dz / distance) * followDistance };
}
