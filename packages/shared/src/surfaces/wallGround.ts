import { ART_VOXELS_PER_M } from "../voxelArt/artGrid.js";
import type { RoomLayout, RoomLayoutWall } from "../roomLayout.js";
import { changesHeight, groundHeight, WALL_REACH_M } from "./groundPlan.js";

/** Part of a wall that stands on one level, in metres from the middle of the wall. */
export type WallRun = { start: number; end: number; groundM: number };

const CUBE_M = 1 / ART_VOXELS_PER_M;
/** A wall sinks this deep into a carpet instead of getting a step on top. */
const SINKS_M = 2 * CUBE_M;
/** Floors this near to a wall can change its ground: a pond has a rim up to here. */
const NEAR_FLOOR_M = 1;

/** Cuts a stretch of wall where the ground under it goes up or down. */
export function runsOnGround(groundAt: (offset: number) => number, start: number, end: number): WallRun[] {
  const runs: WallRun[] = [];
  let highest = 0;
  for (let from = start; from < end; from += CUBE_M) {
    const groundM = groundAt(Math.min(from, end - CUBE_M) + CUBE_M / 2), run = runs.at(-1);
    if (run && Math.max(highest, groundM) - Math.min(run.groundM, groundM) <= SINKS_M) {
      run.groundM = Math.min(run.groundM, groundM);
      highest = Math.max(highest, groundM);
      continue;
    }
    if (run) run.end = from;
    runs.push({ start: from, end, groundM });
    highest = groundM;
  }
  return runs;
}

/** Joins a corner that reaches a little over the edge of a hill to the wall on the hill. */
function withoutLooseEnds(runs: WallRun[]): WallRun[] {
  const [first, second] = runs, last = runs.at(-1)!, before = runs.at(-2);
  if (first && second && first.end - first.start <= WALL_REACH_M && second.groundM > first.groundM) return withoutLooseEnds([{ ...second, start: first.start }, ...runs.slice(2)]);
  if (before && last.end - last.start <= WALL_REACH_M && before.groundM > last.groundM) return [...runs.slice(0, -2), { ...before, end: last.end }];
  return runs;
}

/** The ground along a wall. A wall on the edge of a hill stands on the hill, so both of its sides count. */
export function wallRuns(layout: RoomLayout, wall: RoomLayoutWall): (start: number, end: number) => WallRun[] {
  const flat = wall.axis === "horizontal", halfX = (flat ? wall.length / 2 : 0) + NEAR_FLOOR_M, halfZ = (flat ? 0 : wall.length / 2) + NEAR_FLOOR_M;
  const floors = layout.ground ? (layout.floors ?? []).filter((floor) => Math.abs(floor.x - wall.x) <= floor.width / 2 + halfX && Math.abs(floor.z - wall.z) <= floor.depth / 2 + halfZ) : [];
  if (!floors.some(changesHeight)) return (start, end) => [{ start, end, groundM: 0 }];
  const heightAt = groundHeight({ ...layout, floors }), sides = [-WALL_REACH_M, 0, WALL_REACH_M];
  const groundAt = (offset: number) => Math.max(...sides.map((side) => (flat ? heightAt(wall.x + offset, wall.z + side) : heightAt(wall.x + side, wall.z + offset))));
  return (start, end) => withoutLooseEnds(runsOnGround(groundAt, start, end));
}
