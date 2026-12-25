import { WALK_GRID_STEP_M, walkGridAround, walkGridLineFree, walkGridPosition, type Position, type WalkGrid } from "@gammyverse/shared";

/** A place where a walk may end. A penalty makes a place less wanted by that many metres. */
export type WalkEnd = { at: Position; penaltyM: number };
export type WalkSearch = {
  grid: WalkGrid;
  start: Position;
  ends: readonly WalkEnd[];
  /** The exact rule for a place, for the short ways between a person and the grid. */
  walkable(at: Position): boolean;
  /** How much dearer a metre is at a grid point, for rooms that a walk should go around. 1 where it is missing or 0. */
  costs?: Uint8Array;
};
export type FoundWalk = { points: Position[]; endIndex: number };

/** How far a person may stand from the grid point where the walk begins, in steps. The nearest come first. */
const LINK_REACHES_STEPS = [1, 2, 4] as const;
const LINK_SAMPLE_M = 0.05;
const SAME_PLACE_M = 0.035;
const DIAGONAL = Math.SQRT2;
const NEIGHBOURS = [
  { x: 1, z: 0, steps: 1 }, { x: -1, z: 0, steps: 1 }, { x: 0, z: 1, steps: 1 }, { x: 0, z: -1, steps: 1 },
  { x: 1, z: 1, steps: DIAGONAL }, { x: 1, z: -1, steps: DIAGONAL }, { x: -1, z: 1, steps: DIAGONAL }, { x: -1, z: -1, steps: DIAGONAL },
] as const;

/**
 * The shortest walk from the start to the best of the ends, or null when no end can be reached. The search runs
 * backwards from all ends at once, so many ends cost no more than one, and a closed room is noticed at once.
 */
export function findWalk({ grid, start, ends, walkable, costs }: WalkSearch): FoundWalk | null {
  const cost = (point: number) => costs?.[point] || 1;
  const nearest = ends.reduce<number>((best, end, index) => best < 0 || worth(end) < worth(ends[best]!) ? index : best, -1);
  if (nearest < 0) return null;
  const direct = ends[nearest]!.at;
  if (Math.hypot(direct.x - start.x, direct.z - start.z) < SAME_PLACE_M) return { points: [], endIndex: nearest };
  if (walkGridLineFree(grid, start, direct, point => !grid.blocked[point] && cost(point) === 1)) return { points: [direct], endIndex: nearest };

  const startLinks = new Map(links(grid, start, walkable));
  if (!startLinks.size) return null;
  const { columns, rows, blocked } = grid;
  const field = searchField(blocked.length), { seen, metres, next, round } = field;
  const heap = new CheapestFirst();
  const startColumn = start.x / WALK_GRID_STEP_M - grid.minColumn, startRow = start.z / WALK_GRID_STEP_M - grid.minRow;
  const metresToStart = (point: number) => {
    const column = point % columns, dx = Math.abs(column - startColumn), dz = Math.abs((point - column) / columns - startRow);
    return (Math.max(dx, dz) + (DIAGONAL - 1) * Math.min(dx, dz)) * WALK_GRID_STEP_M;
  };
  const reach = (point: number, metresToEnd: number, towards: number) => {
    if (seen[point] === round && metres[point]! <= metresToEnd) return;
    seen[point] = round;
    metres[point] = metresToEnd;
    next[point] = towards;
    heap.push(metresToEnd + metresToStart(point), point);
  };
  ends.forEach((end, index) => {
    if (!walkable(end.at)) return;
    for (const [point, linkM] of links(grid, end.at, walkable)) reach(point, end.penaltyM + linkM, -1 - index);
  });

  let arrival = -1, arrivalM = Infinity;
  while (heap.size && heap.cheapest < arrivalM) {
    const estimate = heap.cheapest, point = heap.pop(), here = metres[point]!;
    if (estimate > here + metresToStart(point)) continue; // A shorter way to this point was found since.
    const linkM = startLinks.get(point);
    if (linkM !== undefined && here + linkM < arrivalM) { arrival = point; arrivalM = here + linkM; }
    const column = point % columns, row = (point - column) / columns, own = cost(point);
    for (let side = 0; side < NEIGHBOURS.length; side += 1) {
      const { x, z, steps } = NEIGHBOURS[side]!;
      if (column + x < 0 || column + x >= columns || row + z < 0 || row + z >= rows) continue;
      const neighbour = point + z * columns + x;
      // Across a corner only when both sides are free, so nobody scrapes along an edge.
      if (blocked[neighbour] || x !== 0 && z !== 0 && (blocked[point + x] || blocked[point + z * columns])) continue;
      reach(neighbour, here + steps * WALK_GRID_STEP_M * Math.max(own, cost(neighbour)), point);
    }
  }
  if (arrival < 0) return null;

  const way: number[] = [];
  let point = arrival;
  while (point >= 0) { way.push(point); point = next[point]!; }
  const endIndex = -1 - point;
  return { points: straighten(grid, start, way, ends[endIndex]!.at, cost), endIndex };

  function worth(end: WalkEnd) { return end.penaltyM + Math.hypot(end.at.x - start.x, end.at.z - start.z); }
}

/** Counts the free grid points that are connected with a place, up to a limit: a small number means that somebody is shut in. */
export function openGroundM2(grid: WalkGrid, from: Position, walkable: (at: Position) => boolean, limitM2: number): number {
  const limit = Math.ceil(limitM2 / WALK_GRID_STEP_M ** 2);
  const field = searchField(grid.blocked.length);
  const queue: number[] = [];
  const add = (point: number) => { if (!grid.blocked[point] && field.seen[point] !== field.round) { field.seen[point] = field.round; queue.push(point); } };
  for (const [point] of links(grid, from, walkable)) add(point);
  for (let index = 0; index < queue.length && queue.length < limit; index += 1) {
    const point = queue[index]!, column = point % grid.columns;
    if (column > 0) add(point - 1);
    if (column < grid.columns - 1) add(point + 1);
    if (point >= grid.columns) add(point - grid.columns);
    if (point + grid.columns < grid.blocked.length) add(point + grid.columns);
  }
  return queue.length * WALK_GRID_STEP_M ** 2;
}

/** The free grid points that a place is joined to by a short straight way, with its length. */
function links(grid: WalkGrid, at: Position, walkable: (at: Position) => boolean): Array<[number, number]> {
  for (const steps of LINK_REACHES_STEPS) {
    const found: Array<[number, number]> = [];
    for (const point of walkGridAround(grid, at, steps)) {
      if (grid.blocked[point]) continue;
      const to = walkGridPosition(grid, point), metres = Math.hypot(to.x - at.x, to.z - at.z);
      if (metres < 1e-6) return [[point, 0]];
      const samples = Math.ceil(metres / LINK_SAMPLE_M);
      let clear = true;
      for (let sample = 1; clear && sample < samples; sample += 1) clear = walkable({ x: at.x + (to.x - at.x) * sample / samples, z: at.z + (to.z - at.z) * sample / samples });
      if (clear) found.push([point, metres]);
    }
    if (found.length) return found;
  }
  return [];
}

/** Leaves out every corner that a straight line can pass by. Rooms that the way goes around stay untouched by the shortcuts. */
function straighten(grid: WalkGrid, start: Position, way: readonly number[], end: Position, cost: (point: number) => number): Position[] {
  const corners: Array<{ at: Position; dearBefore: number }> = [{ at: start, dearBefore: 0 }];
  let dear = 0;
  way.forEach((point, index) => {
    if (cost(point) > 1) dear += 1;
    const before = way[index - 1], after = way[index + 1];
    if (before === undefined || after === undefined || point - before !== after - point) corners.push({ at: walkGridPosition(grid, point), dearBefore: dear });
  });
  corners.push({ at: end, dearBefore: dear });
  const points: Position[] = [];
  let from = 0;
  while (from < corners.length - 1) {
    let to = corners.length - 1;
    for (; to > from + 1; to -= 1) {
      // A shortcut may cross no more of other people's rooms than the way that it replaces.
      const mayCross = corners[to]!.dearBefore - corners[from]!.dearBefore, crossed = new Set<number>();
      if (walkGridLineFree(grid, corners[from]!.at, corners[to]!.at, point => !grid.blocked[point] && (cost(point) === 1 || crossed.add(point).size <= mayCross))) break;
    }
    const next = corners[to]!.at, last = points.at(-1) ?? start;
    if (Math.hypot(next.x - last.x, next.z - last.z) >= SAME_PLACE_M) points.push(next);
    from = to;
  }
  return points;
}

type SearchField = { seen: Uint32Array; metres: Float64Array; next: Int32Array; round: number };
let sharedField: SearchField = { seen: new Uint32Array(0), metres: new Float64Array(0), next: new Int32Array(0), round: 0 };
/** One set of tables for all searches of this thread. `round` tells the marks of this search from older ones. */
function searchField(points: number): SearchField {
  if (sharedField.seen.length < points || sharedField.round === 2 ** 32 - 1) sharedField = { seen: new Uint32Array(points), metres: new Float64Array(points), next: new Int32Array(points), round: 0 };
  sharedField.round += 1;
  return sharedField;
}

/** A binary heap of grid points, the cheapest first. */
class CheapestFirst {
  private readonly keys: number[] = [];
  private readonly points: number[] = [];
  get size() { return this.keys.length; }
  get cheapest() { return this.keys[0]!; }

  push(key: number, point: number) {
    let index = this.keys.length;
    this.keys.push(key); this.points.push(point);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (this.keys[parent]! <= key) break;
      this.keys[index] = this.keys[parent]!; this.points[index] = this.points[parent]!;
      index = parent;
    }
    this.keys[index] = key; this.points[index] = point;
  }

  pop(): number {
    const first = this.points[0]!, key = this.keys.pop()!, point = this.points.pop()!, size = this.keys.length;
    if (!size) return first;
    let index = 0;
    for (let child = 1; child < size; child = index * 2 + 1) {
      if (child + 1 < size && this.keys[child + 1]! < this.keys[child]!) child += 1;
      if (this.keys[child]! >= key) break;
      this.keys[index] = this.keys[child]!; this.points[index] = this.points[child]!;
      index = child;
    }
    this.keys[index] = key; this.points[index] = point;
    return first;
  }
}
