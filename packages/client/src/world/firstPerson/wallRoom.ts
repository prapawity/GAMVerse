import type { RoomLayout } from "@gammyverse/shared";
import { sightWalls, type SightWall } from "./sightLines";

// Room in front of the eyes. Somebody who walks up to a wall would see nothing but one flat colour, and could not tell
// where the floor ends or the way out is. So the eyes step back from a near wall and look down a little.

/** A wall in the middle of the picture is never nearer than this, if there is room behind. */
export const LEAST_ROOM_M = 0.9;
/** From this far away the floor in front of a wall is in the picture. */
export const GOOD_ROOM_M = 1.9;
/** The eyes stay this far away from the wall behind. */
export const BEHIND_ROOM_M = 0.28;
/** How far the look goes down in front of a near wall. */
export const NEAR_WALL_DOWN_RAD = (11 * Math.PI) / 180;
/** Time in which the eyes step back or come forward again. */
export const STEP_BACK_EASE_S = 0.22;
const FAN_RAD = [-0.56, -0.28, 0, 0.28, 0.56] as const, FAR_M = 8;

type Point = { x: number; z: number };
/** Way of a look with this yaw; 0 looks north. */
const wayOf = (yawRad: number): Point => ({ x: -Math.sin(yawRad), z: -Math.cos(yawRad) });

/** How far one can look from `from` until a wall comes, at most 8 m. */
export function freeWayM(from: Point, yawRad: number, walls: readonly SightWall[]): number {
  const way = wayOf(yawRad);
  let nearest = FAR_M;
  for (const wall of walls) {
    let enter = 0, leave = nearest;
    for (const [start, along, low, high] of [[from.x, way.x, wall.left, wall.right], [from.z, way.z, wall.top, wall.bottom]] as const) {
      if (Math.abs(along) < 1e-9) { if (start < low || start > high) { leave = -1; break; } continue; }
      const one = (low - start) / along, two = (high - start) / along;
      enter = Math.max(enter, Math.min(one, two)); leave = Math.min(leave, Math.max(one, two));
    }
    if (enter <= leave) nearest = Math.min(nearest, enter);
  }
  return nearest;
}

/** `backM` is how far the eyes step back along the look, `near` runs from 0 to 1 while a wall fills more of the picture. */
export type WallRoom = { backM: number; near: number };
export function roomBefore(from: Point, yawRad: number, walls: readonly SightWall[]): WallRoom {
  const ahead = FAN_RAD.map((turn) => freeWayM(from, yawRad + turn, walls) * Math.cos(turn)), missing = ahead.map((m) => Math.max(0, GOOD_ROOM_M - m)), middle = ahead[FAN_RAD.length >> 1]!;
  const wanted = Math.max(LEAST_ROOM_M - middle, missing.reduce((sum, m) => sum + m, 0) / missing.length);
  // Never through the wall behind.
  const backM = Math.min(Math.max(0, wanted), Math.max(0, freeWayM(from, yawRad + Math.PI, walls) - BEHIND_ROOM_M));
  return { backM, near: Math.min(1, Math.max(0, wanted) / (GOOD_ROOM_M - 0.4)) };
}

/** Keeps the way back and the look down calm from frame to frame. */
export class RoomBeforeWalls {
  private readonly walls: SightWall[];
  private shown: WallRoom | null = null;
  constructor(layout: RoomLayout) { this.walls = sightWalls(layout); }

  reset(): void { this.shown = null; }

  step(from: Point, yawRad: number, deltaS: number, still = false): WallRoom {
    const wanted = roomBefore(from, yawRad, this.walls), share = still || !this.shown ? 1 : 1 - Math.exp(-Math.max(0, deltaS) / STEP_BACK_EASE_S), last = this.shown ?? wanted;
    const behind = Math.max(0, freeWayM(from, yawRad + Math.PI, this.walls) - BEHIND_ROOM_M);
    // Turning round brings another wall behind the eyes at once; there is no time to be calm about that.
    this.shown = { backM: Math.min(behind, last.backM + (wanted.backM - last.backM) * share), near: last.near + (wanted.near - last.near) * share };
    return this.shown;
  }
}

/** Looking down in front of a wall; whoever looks up or down by themselves is left alone. */
export function lookDownRad(near: number, pitchRad: number): number {
  return near * NEAR_WALL_DOWN_RAD * Math.max(0, 1 - Math.abs(pitchRad) / (NEAR_WALL_DOWN_RAD * 2.5));
}
