import { campusWorldFromConfig, isPositionWalkable } from "../index.js";
import type { RoomLayout, RoomLayoutFloor } from "../roomLayout.js";

// Measures a finished map: how far people really walk, and what one sees on the ground. The tests use it.

const WALK_CELL_M = 0.25, GROUND_CELL_M = 0.5, DESK_REACH_M = 1.4, ON_EDGE_M = 0.01;
/** The neighbours of a cell in eight directions: columns, rows, metres. */
const NEXT = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]] as const;

/** Metres from the arrival point to every private desk, around walls, furniture and water, by zone id. Infinity for a desk that nobody can reach. */
export function walksToDesks(layout: RoomLayout): Map<string, number> {
  const world = campusWorldFromConfig({ version: 1, layout }), { width, depth } = layout.dimensions!, columns = Math.floor(width / WALK_CELL_M), rows = Math.floor(depth / WALK_CELL_M);
  const cellAt = (x: number, z: number) => Math.floor((z + depth / 2) / WALK_CELL_M) * columns + Math.floor((x + width / 2) / WALK_CELL_M);
  const far = new Float64Array(columns * rows).fill(Infinity), free = new Int8Array(columns * rows).fill(-1);
  const isFree = (cell: number): boolean => { if (free[cell]! < 0) free[cell] = isPositionWalkable({ x: ((cell % columns) + 0.5) * WALK_CELL_M - width / 2, z: (Math.floor(cell / columns) + 0.5) * WALK_CELL_M - depth / 2 }, world) ? 1 : 0; return free[cell] === 1; };
  // Cells wait in rings, one for each metre of distance; within a ring they are visited again when a shorter way turns up.
  const start = cellAt(layout.spawnPoint!.x, layout.spawnPoint!.z), rings: number[][] = [[start]];
  far[start] = 0;
  for (let ring = 0; ring < rings.length; ring += 1) for (const cell of rings[ring] ?? []) {
    if (Math.floor(far[cell]!) < ring) continue;
    const column = cell % columns, row = (cell - column) / columns;
    for (const [dx, dz, long] of NEXT) {
      const c = column + dx, r = row + dz, next = r * columns + c, metres = far[cell]! + long * WALK_CELL_M;
      if (c < 0 || r < 0 || c >= columns || r >= rows || metres >= far[next]! || !isFree(next)) continue;
      far[next] = metres; (rings[Math.floor(metres)] ??= []).push(next);
    }
  }
  return new Map(layout.zones.filter(({ kind }) => kind === "private").map(({ id, x, z }) => {
    let nearest = Infinity;
    for (let dx = -DESK_REACH_M; dx <= DESK_REACH_M; dx += WALK_CELL_M) for (let dz = -DESK_REACH_M; dz <= DESK_REACH_M; dz += WALK_CELL_M) nearest = Math.min(nearest, far[cellAt(x + dx, z + dz)] ?? Infinity);
    return [id, nearest];
  }));
}

const covers = ({ x, z, width, depth, shape }: RoomLayoutFloor, px: number, pz: number): boolean => { const dx = Math.abs(px - x) / (width / 2 + ON_EDGE_M), dz = Math.abs(pz - z) / (depth / 2 + ON_EDGE_M); return shape === "round" ? dx * dx + dz * dz <= 1 : dx <= 1 && dz <= 1; };

/** All ground that hangs together with the starting places, as a question about a place. `isGround` tells from the floors at a place, the visible one first, whether it belongs to it. */
export function connected(layout: RoomLayout, isGround: (floors: readonly RoomLayoutFloor[]) => boolean, starts: readonly { x: number; z: number }[]): (x: number, z: number) => boolean {
  const { width, depth } = layout.dimensions!, columns = Math.floor(width / GROUND_CELL_M), rows = Math.floor(depth / GROUND_CELL_M), seen = new Set<number>(), todo: [number, number][] = [];
  const columnOf = (x: number) => Math.min(columns - 1, Math.max(0, Math.floor((x + width / 2) / GROUND_CELL_M))), rowOf = (z: number) => Math.min(rows - 1, Math.max(0, Math.floor((z + depth / 2) / GROUND_CELL_M)));
  // The floors of each cell, the visible one first: later floors lie on top.
  const at: RoomLayoutFloor[][] = [];
  for (const floor of layout.floors!) for (let row = rowOf(floor.z - floor.depth / 2); row <= rowOf(floor.z + floor.depth / 2); row += 1) for (let column = columnOf(floor.x - floor.width / 2); column <= columnOf(floor.x + floor.width / 2); column += 1) {
    if (covers(floor, (column + 0.5) * GROUND_CELL_M - width / 2, (row + 0.5) * GROUND_CELL_M - depth / 2)) (at[row * columns + column] ??= []).unshift(floor);
  }
  const visit = (column: number, row: number): void => {
    if (column < 0 || row < 0 || column >= columns || row >= rows || seen.has(row * columns + column) || !isGround(at[row * columns + column] ?? [])) return;
    seen.add(row * columns + column); todo.push([column, row]);
  };
  for (const { x, z } of starts) visit(columnOf(x), rowOf(z));
  for (let place = todo.pop(); place; place = todo.pop()) for (const [dx, dz] of NEXT.slice(0, 4)) visit(place[0] + dx, place[1] + dz);
  return (x, z) => seen.has(rowOf(z) * columns + columnOf(x));
}
