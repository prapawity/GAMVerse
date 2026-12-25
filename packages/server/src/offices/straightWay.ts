import type { Position, WorldConfig } from "@gammyverse/shared";
import { ghostCollisionWorld } from "./ghostCollision.js";

type Wall = WorldConfig["walls"][number];
/** The part of the way, from 0 to 1, that lies between two parallel edges. */
function between(from: number, to: number, middle: number, size: number): [number, number] {
  const length = to - from, near = middle - size / 2 - from, far = middle + size / 2 - from;
  if (length === 0) return near <= 0 && far >= 0 ? [0, 1] : [1, 0];
  return length > 0 ? [near / length, far / length] : [far / length, near / length];
}
/** True when the straight way between two places touches this blocker. */
export function crosses(from: Position, to: Position, wall: Wall): boolean {
  const [west, east] = between(from.x, to.x, wall.x, wall.width), [north, south] = between(from.z, to.z, wall.z, wall.depth);
  return Math.max(west, north, 0) <= Math.min(east, south, 1);
}

/** True when no wall, water or cliff lies between two places. Furniture does not count. */
export function isStraightWayFree(from: Position, to: Position, world: WorldConfig): boolean {
  const { cellSize, cells } = ghostCollisionWorld(world).collisionGrid!, cell = (place: number) => Math.floor(place / cellSize);
  for (let x = cell(Math.min(from.x, to.x)); x <= cell(Math.max(from.x, to.x)); x += 1) for (let z = cell(Math.min(from.z, to.z)); z <= cell(Math.max(from.z, to.z)); z += 1) {
    if (cells.get(`${x},${z}`)?.some((wall) => crosses(from, to, wall))) return false;
  }
  return true;
}
