import { blockerClearanceM, overlapsBlocker, type Blocker, type Position, type WorldConfig } from "./index.js";

/** Side of one square of the grid that ways are searched on. */
export const WALK_GRID_STEP_M = 0.25;
/** The least extra room that a grid point keeps from every blocker. */
export const WALK_GRID_MARGIN_M = 0.04;
/** More than any error of the arithmetic. */
const MARGIN_RESERVE_M = 0.002;
/**
 * The extra room for a blocker that lets people as near as this. With it, each straight step between free neighbours is
 * free over its whole length, so no step needs a check of its own. In the middle of a step a corner is half a step from
 * both ends, so the nearer people may come, as at a shore or a cliff, the more the ends have to keep.
 */
export const walkGridMarginM = (clearanceM: number) => Math.max(WALK_GRID_MARGIN_M, Math.hypot(clearanceM, WALK_GRID_STEP_M / 2) - clearanceM + MARGIN_RESERVE_M);

/** Which points of a fine grid somebody can stand on. The points are whole multiples of the step in map coordinates. */
export type WalkGrid = { columns: number; rows: number; minColumn: number; minRow: number; blocked: Uint8Array };

/** The blockers that `isPositionWalkable` asks for, without the ones that move or depend on the person. */
export function staticBlockers(world: Pick<WorldConfig, "collisionGrid" | "walls" | "obstacles">): Iterable<Blocker> {
  return world.collisionGrid ? new Set([...world.collisionGrid.cells.values()].flat()) : [...world.walls, ...world.obstacles];
}

/** The grid of a map for people of one size. `blockers` says what is in the way; without it, all that stands still. */
export function makeWalkGrid(world: WorldConfig, blockers: Iterable<Blocker> = staticBlockers(world)): WalkGrid {
  const minColumn = -Math.floor(world.width / 2 / WALK_GRID_STEP_M);
  const minRow = -Math.floor(world.depth / 2 / WALK_GRID_STEP_M);
  const columns = 1 - 2 * minColumn;
  const rows = 1 - 2 * minRow;
  const grid: WalkGrid = { columns, rows, minColumn, minRow, blocked: new Uint8Array(columns * rows) };
  const edgeColumns = Math.ceil((world.playerRadius - (world.width / 2 + minColumn * WALK_GRID_STEP_M)) / WALK_GRID_STEP_M - 1e-9);
  const edgeRows = Math.ceil((world.playerRadius - (world.depth / 2 + minRow * WALK_GRID_STEP_M)) / WALK_GRID_STEP_M - 1e-9);
  for (let row = 0; row < rows; row += 1) {
    if (row < edgeRows || row >= rows - edgeRows) { grid.blocked.fill(1, row * columns, (row + 1) * columns); continue; }
    grid.blocked.fill(1, row * columns, row * columns + edgeColumns);
    grid.blocked.fill(1, (row + 1) * columns - edgeColumns, (row + 1) * columns);
  }
  blockWalkGrid(grid, blockers, world.playerRadius);
  return grid;
}

/** Marks the points that these blockers take. */
export function blockWalkGrid(grid: WalkGrid, blockers: Iterable<Blocker>, playerRadiusM: number, excludedVehiclePropId?: string) {
  for (const blocker of blockers) {
    if (excludedVehiclePropId && blocker.vehiclePropId === excludedVehiclePropId) continue;
    const clearanceM = blockerClearanceM(blocker, playerRadiusM), marginM = walkGridMarginM(clearanceM), reachM = clearanceM + marginM;
    const first = { column: Math.ceil((blocker.x - blocker.width / 2 - reachM) / WALK_GRID_STEP_M) - grid.minColumn, row: Math.ceil((blocker.z - blocker.depth / 2 - reachM) / WALK_GRID_STEP_M) - grid.minRow };
    const last = { column: Math.floor((blocker.x + blocker.width / 2 + reachM) / WALK_GRID_STEP_M) - grid.minColumn, row: Math.floor((blocker.z + blocker.depth / 2 + reachM) / WALK_GRID_STEP_M) - grid.minRow };
    for (let row = Math.max(0, first.row); row <= Math.min(grid.rows - 1, last.row); row += 1) {
      for (let column = Math.max(0, first.column); column <= Math.min(grid.columns - 1, last.column); column += 1) {
        const point = row * grid.columns + column;
        if (!grid.blocked[point] && overlapsBlocker((column + grid.minColumn) * WALK_GRID_STEP_M, (row + grid.minRow) * WALK_GRID_STEP_M, blocker, playerRadiusM, marginM)) grid.blocked[point] = 1;
      }
    }
  }
}

export function walkGridPosition(grid: WalkGrid, point: number): Position {
  const column = point % grid.columns;
  return { x: (column + grid.minColumn) * WALK_GRID_STEP_M, z: ((point - column) / grid.columns + grid.minRow) * WALK_GRID_STEP_M };
}

/** The points around a position, up to so many steps away, also the blocked ones. */
export function* walkGridAround(grid: WalkGrid, position: Position, steps: number): Generator<number> {
  const column = Math.round(position.x / WALK_GRID_STEP_M) - grid.minColumn;
  const row = Math.round(position.z / WALK_GRID_STEP_M) - grid.minRow;
  for (let z = Math.max(0, row - steps); z <= Math.min(grid.rows - 1, row + steps); z += 1) {
    for (let x = Math.max(0, column - steps); x <= Math.min(grid.columns - 1, column + steps); x += 1) yield z * grid.columns + x;
  }
}

/** True when a straight line between two places stays on free ground. It asks all four corners of every square it touches. */
export function walkGridLineFree(grid: WalkGrid, from: Position, to: Position, free: (point: number) => boolean = point => !grid.blocked[point]): boolean {
  const startX = from.x / WALK_GRID_STEP_M - grid.minColumn, startZ = from.z / WALK_GRID_STEP_M - grid.minRow;
  const endX = to.x / WALK_GRID_STEP_M - grid.minColumn, endZ = to.z / WALK_GRID_STEP_M - grid.minRow;
  if (Math.min(startX, endX, startZ, endZ) < 0 || Math.max(startX, endX) > grid.columns - 1 || Math.max(startZ, endZ) > grid.rows - 1) return false;
  const dx = endX - startX, dz = endZ - startZ;
  // The places where the line crosses a grid line, in order; between two of them it stays in one square.
  let done = 0;
  while (done < 1) {
    const x = startX + dx * done, z = startZ + dz * done;
    const next = Math.min(1, nextCrossing(x, dx, done), nextCrossing(z, dz, done));
    const middle = (done + next) / 2;
    if (!squareFree(startX + dx * middle, startZ + dz * middle)) return false;
    done = next;
  }
  return squareFree(startX, startZ) && squareFree(endX, endZ);

  function squareFree(x: number, z: number) {
    const left = Math.floor(x), top = Math.floor(z), right = Math.ceil(x), bottom = Math.ceil(z);
    return free(top * grid.columns + left) && free(top * grid.columns + right) && free(bottom * grid.columns + left) && free(bottom * grid.columns + right);
  }
}

const CROSSING_TOLERANCE = 1e-9;
/** How far along the line (0 to 1) it meets the next whole number after `value`. */
function nextCrossing(value: number, delta: number, done: number) {
  if (delta === 0) return 1;
  const whole = delta > 0 ? Math.floor(value + CROSSING_TOLERANCE) + 1 : Math.ceil(value - CROSSING_TOLERANCE) - 1;
  return done + (whole - value) / delta;
}
