import { ART_VOXELS_PER_M, MAX_FLOOR_RISE_M, type GroundHeight } from "@gammyverse/shared";

type Place = { x: number; y: number; z: number };
const STEP_M = 1 / ART_VOXELS_PER_M, LOWEST_M = -0.5;

/** Where a line of sight that comes from above first meets the ground. The side of a hill counts as the ground at its foot or edge. */
export function groundUnderRay(origin: Place, direction: Place, heightAt: GroundHeight): { x: number; z: number } | null {
  if (direction.y >= 0) return null;
  for (let level = Math.min(MAX_FLOOR_RISE_M, origin.y); level >= LOWEST_M; level -= STEP_M) {
    const share = (level - origin.y) / direction.y, x = origin.x + direction.x * share, z = origin.z + direction.z * share;
    if (heightAt(x, z) >= level - STEP_M / 2) return { x, z };
  }
  return null;
}
