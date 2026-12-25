import { ART_VOXELS_PER_M, MAX_FLOOR_RISE_M, type GroundHeight } from "@gammyverse/shared";

type Place = { x: number; y: number; z: number };
/** A thing on the ground, or `elevation` metres above it on a table. */
type Carried = { x: number; z: number; elevation: number };
const STEP_M = 1 / ART_VOXELS_PER_M, LOWEST_M = -0.5;

/**
 * Where a line of sight that comes from above first meets the ground, or the level this far above it. The side of a
 * hill counts as the ground at its foot or edge.
 */
export function groundUnderRay(origin: Place, direction: Place, heightAt: GroundHeight, aboveM = 0): { x: number; z: number } | null {
  if (direction.y >= 0) return null;
  for (let level = Math.min(MAX_FLOOR_RISE_M, origin.y - aboveM); level >= LOWEST_M; level -= STEP_M) {
    const share = (level + aboveM - origin.y) / direction.y, x = origin.x + direction.x * share, z = origin.z + direction.z * share;
    if (heightAt(x, z) >= level - STEP_M / 2) return { x, z };
  }
  return null;
}

/** How far a thing moves that is dragged from one place to another: up and down with the ground, and with what it stands on. */
export function dragStep(from: Carried, to: Carried, heightAt: GroundHeight): Place {
  return { x: to.x - from.x, y: heightAt(to.x, to.z) + to.elevation - heightAt(from.x, from.z) - from.elevation, z: to.z - from.z };
}
