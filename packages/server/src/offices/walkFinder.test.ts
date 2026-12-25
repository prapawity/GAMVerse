import assert from "node:assert/strict";
import test from "node:test";
import { WORLD, isPositionWalkable, makeBlockerGrid, makeWalkGrid, walkGridPosition, type Blocker, type Position, type WorldConfig } from "@gammyverse/shared";
import { findWalk, openGroundM2 } from "./walkFinder.js";
import { walkAlong } from "./routeProgress.js";

const world = (blockers: Blocker[], size = 20): WorldConfig => ({ ...WORLD, width: size, depth: size, walls: blockers, obstacles: [], collisionGrid: makeBlockerGrid(blockers) });
const search = (map: WorldConfig, start: Position, ends: Position[], more: { penalties?: number[]; costs?: Uint8Array } = {}) => findWalk({
  grid: makeWalkGrid(map), start, ends: ends.map((at, index) => ({ at, penaltyM: more.penalties?.[index] ?? 0 })), walkable: at => isPositionWalkable(at, map), costs: more.costs,
});
const length = (start: Position, points: readonly Position[]) => points.reduce((sum, point, index) => sum + Math.hypot(point.x - (points[index - 1] ?? start).x, point.z - (points[index - 1] ?? start).z), 0);

const near = (at: Position, end: Position) => assert.ok(Math.hypot(at.x - end.x, at.z - end.z) < 0.04, `ended at ${JSON.stringify(at)}`);

/** Walks with the room's own movement rule. Returns where the person ends. */
function walk(map: WorldConfig, start: Position, points: Position[], speed = 6.3) {
  const route = { points, index: 0 }, fast = { ...map, movementSpeed: speed };
  let at = start;
  for (let tick = 0; tick < 2000; tick += 1) {
    const step = walkAlong(route, at, 0.05, fast);
    assert.ok(!step.heldUp, `held up at ${JSON.stringify(step.position)}`);
    assert.ok(isPositionWalkable(step.position, map));
    at = step.position;
    if (step.arrived) return at;
  }
  return at;
}

test("a clear way is one straight line to the exact place", () => {
  assert.deepEqual(search(world([]), { x: -8, z: 1.1 }, [{ x: 7.13, z: -3.2 }]), { points: [{ x: 7.13, z: -3.2 }], endIndex: 0 });
  assert.deepEqual(search(world([]), { x: 1, z: 1 }, [{ x: 1, z: 1.01 }]), { points: [], endIndex: 0 });
});

test("a wall is walked around by the short side, through a door of one metre", () => {
  const wall = [{ x: 0, z: -3, width: 0.2, depth: 14 }], start = { x: -3, z: 2 }, end = { x: 3, z: 2 };
  const around = search(world(wall), start, [end])!;
  near(walk(world(wall), start, around.points), end);
  assert.ok(length(start, around.points) < 8.6, `${length(start, around.points)} m`);
  const door = [{ x: 0, z: -5.25, width: 0.2, depth: 9.5 }, { x: 0, z: 5.25, width: 0.2, depth: 9.5 }];
  const through = search(world(door), start, [end])!;
  near(walk(world(door), start, through.points), end);
  assert.ok(length(start, through.points) < 8, `${length(start, through.points)} m`);
});

test("the best of many ends is chosen, with its penalty counted in metres", () => {
  const ends = [{ x: 8, z: 0 }, { x: 3, z: 0 }, { x: -4, z: 0 }];
  assert.equal(search(world([]), { x: 0, z: 0 }, ends)!.endIndex, 1);
  assert.equal(search(world([]), { x: 0, z: 0 }, ends, { penalties: [0, 6, 6] })!.endIndex, 0);
  const wall = [{ x: 1.5, z: 0, width: 0.2, depth: 18.5 }];
  assert.equal(search(world(wall), { x: 0, z: 0 }, ends)!.endIndex, 2, "behind a wall the nearer end is farther to walk");
});

test("no way is said when a room is closed, from inside and from outside", () => {
  const room = [{ x: 0, z: -2, width: 4.2, depth: 0.2 }, { x: 0, z: 2, width: 4.2, depth: 0.2 }, { x: -2, z: 0, width: 0.2, depth: 4.2 }, { x: 2, z: 0, width: 0.2, depth: 4.2 }];
  assert.equal(search(world(room), { x: 0, z: 0 }, [{ x: 6, z: 0 }]), null);
  assert.equal(search(world(room), { x: 6, z: 0 }, [{ x: 0, z: 0 }]), null);
  assert.equal(search(world(room), { x: 6, z: 0 }, []), null);
  const grid = makeWalkGrid(world(room)), walkable = (at: Position) => isPositionWalkable(at, world(room));
  const inside = openGroundM2(grid, { x: 0, z: 0 }, walkable, 100);
  assert.ok(inside > 6 && inside < 14, `${inside} m²`);
  assert.ok(openGroundM2(grid, { x: 6, z: 0 }, walkable, 100) >= 100);
});

test("a room that costs more is walked around, but it is crossed when there is no other way", () => {
  const map = world([]), grid = makeWalkGrid(map), costs = new Uint8Array(grid.blocked.length);
  const costly = (from: number, to: number) => { for (let row = 0; row < grid.rows; row += 1) for (let column = 0; column < grid.columns; column += 1) {
    const x = (column + grid.minColumn) * 0.25, z = (row + grid.minRow) * 0.25;
    if (Math.abs(x) <= 2 && z >= from && z <= to) costs[row * grid.columns + column] = 10;
  } };
  const start = { x: -6, z: 0 }, end = { x: 6, z: 0 };
  costly(-3, 3);
  const around = search(map, start, [end], { costs })!;
  for (let index = 0, from: Position = start; index < around.points.length; from = around.points[index]!, index += 1) {
    const to = around.points[index]!;
    for (let step = 0; step <= 100; step += 1) assert.ok(Math.abs(from.x + (to.x - from.x) * step / 100) > 1.99 || Math.abs(from.z + (to.z - from.z) * step / 100) > 2.99, "the walk goes through the room");
  }
  costly(-10, 10);
  assert.deepEqual(search(map, start, [end], { costs })!.points.at(-1), end);
});

test("a way that must cross one room takes no shortcut through the next ones", () => {
  // Desk places side by side north of z = 0 with an aisle south of them. The way in leads through the first one.
  const wall: Blocker[] = [{ x: -4, z: 5, width: 0.5, depth: 10 }], map = world(wall), grid = makeWalkGrid(map), costs = new Uint8Array(grid.blocked.length);
  for (let point = 0; point < costs.length; point += 1) { const at = walkGridPosition(grid, point); if (at.x >= -6 && at.x <= 6 && at.z <= 0) costs[point] = 10; }
  const start = { x: -7, z: 1 }, end = { x: 7, z: -1 }, found = search(map, start, [end], { costs })!;
  let throughM = 0;
  for (let index = 0, from: Position = start; index < found.points.length; from = found.points[index]!, index += 1) {
    const to = found.points[index]!, metres = Math.hypot(to.x - from.x, to.z - from.z);
    for (let m = 0; m < metres; m += 0.05) { const at = { x: from.x + (to.x - from.x) * m / metres, z: from.z + (to.z - from.z) * m / metres }; if (Math.abs(at.x) < 6 && at.z < -0.05) throughM += 0.05; }
  }
  assert.ok(throughM < 3.5, `${throughM} m through rooms`);
});

test("walks through crowded rooms never get stuck, also at three times the speed", () => {
  let state = 3, found = 0;
  const next = (from: number, to: number) => { state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0; return from + state / 2 ** 32 * (to - from); };
  for (let map = 0; map < 12; map += 1) {
    const blockers: Blocker[] = Array.from({ length: 60 }, (_, index) => ({ x: next(-9, 9), z: next(-9, 9), width: index % 2 ? 0.1 : next(0.4, 2.2), depth: index % 2 ? next(0.5, 4) : next(0.4, 2.2), ...(index % 4 === 0 ? { playerClearanceRadius: 0.2 } : {}) }));
    const place = () => { for (;;) { const at = { x: next(-9.5, 9.5), z: next(-9.5, 9.5) }; if (isPositionWalkable(at, world(blockers))) return at; } };
    for (let pair = 0; pair < 25; pair += 1) {
      const start = place(), end = place(), way = search(world(blockers), start, [end]);
      if (!way) continue;
      found += 1;
      for (const speed of [6.3, 18.9]) { near(walk(world(blockers), start, way.points, speed), end); }
    }
  }
  assert.ok(found > 150, `only ${found} ways`);
});
