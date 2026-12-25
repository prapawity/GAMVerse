import assert from "node:assert/strict";
import test from "node:test";
import { WORLD, blockerClearanceM, isPositionWalkable, makeBlockerGrid, type Blocker, type Position, type WorldConfig } from "./index.js";
import { WALK_GRID_STEP_M, walkGridMarginM, blockWalkGrid, makeWalkGrid, walkGridLineFree, walkGridPosition } from "./walkGrid.js";

/** A small deterministic source of numbers, so a failure can be repeated. */
function numbers(seed: number) {
  let state = seed;
  return (from: number, to: number) => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return from + state / 2 ** 32 * (to - from);
  };
}

/** Thin walls, chairs that let people nearer, boxes, shores and cliffs, anywhere on a 20 m map. */
function crowdedWorld(seed: number, playerRadius: number): WorldConfig {
  const next = numbers(seed);
  const blockers: Blocker[] = Array.from({ length: 45 }, (_, index) => ({
    x: next(-9, 9), z: next(-9, 9),
    width: index % 3 === 0 ? 0.1 : next(0.4, 2), depth: index % 3 === 1 ? 0.1 : next(0.4, 2),
    ...(index % 3 === 2 ? { playerClearanceRadius: 0.2 } : index % 6 === 1 ? { edgeClearanceM: 0.12 } : index % 6 === 0 ? { edgeClearanceM: 0.16 } : {}),
  }));
  return { ...WORLD, width: 20, depth: 19, playerRadius, walls: [], obstacles: blockers, collisionGrid: makeBlockerGrid(blockers) };
}

function everyStep(from: Position, to: Position, check: (at: Position) => void) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.01));
  for (let step = 0; step <= steps; step += 1) check({ x: from.x + (to.x - from.x) * step / steps, z: from.z + (to.z - from.z) * step / steps });
}

test("free grid points are walkable and blocked ones have less than the margin", () => {
  for (const radius of [0.25, 0.48]) {
    const world = crowdedWorld(7, radius);
    const grid = makeWalkGrid(world);
    let free = 0;
    for (let point = 0; point < grid.blocked.length; point += 1) {
      const at = walkGridPosition(grid, point);
      if (!grid.blocked[point]) { free += 1; assert.ok(isPositionWalkable(at, world), JSON.stringify(at)); continue; }
      const nearBlocker = world.obstacles.some(blocker => {
        const dx = Math.max(0, Math.abs(at.x - blocker.x) - blocker.width / 2), dz = Math.max(0, Math.abs(at.z - blocker.z) - blocker.depth / 2);
        const clearanceM = blockerClearanceM(blocker, radius);
        return Math.hypot(dx, dz) < clearanceM + walkGridMarginM(clearanceM) + 1e-9;
      });
      assert.ok(nearBlocker || Math.abs(at.x) > world.width / 2 - radius || Math.abs(at.z) > world.depth / 2 - radius, `blocked for nothing at ${JSON.stringify(at)}`);
    }
    assert.ok(free > 500, `only ${free} free points`);
  }
});

test("every step between free neighbours is free over its whole length", () => {
  for (const seed of [1, 2, 3, 4]) {
    const world = crowdedWorld(seed, 0.25);
    const grid = makeWalkGrid(world);
    for (let point = 0; point < grid.blocked.length; point += 1) {
      const column = point % grid.columns;
      if (grid.blocked[point] || column === grid.columns - 1 || point + grid.columns >= grid.blocked.length) continue;
      const right = point + 1, below = point + grid.columns, across = below + 1;
      const from = walkGridPosition(grid, point);
      if (!grid.blocked[right]) everyStep(from, walkGridPosition(grid, right), at => assert.ok(isPositionWalkable(at, world)));
      if (!grid.blocked[below]) everyStep(from, walkGridPosition(grid, below), at => assert.ok(isPositionWalkable(at, world)));
      if (!grid.blocked[right] && !grid.blocked[below] && !grid.blocked[across]) everyStep(from, walkGridPosition(grid, across), at => assert.ok(isPositionWalkable(at, world)));
    }
  }
});

test("a step does not touch the narrow end of a shore or a cliff between its two ends", () => {
  for (const clearanceM of [0.12, 0.16, 0.2]) for (let gapM = 0.05; gapM < 0.3; gapM += 0.005) {
    const tip = { x: WALK_GRID_STEP_M / 2, z: 0, width: 0.02, depth: 2, edgeClearanceM: clearanceM };
    const world = { ...WORLD, width: 20, depth: 20, playerRadius: 0.25, walls: [{ ...tip, z: gapM + tip.depth / 2 }], obstacles: [], collisionGrid: undefined };
    const from = { x: 0, z: 0 }, to = { x: WALK_GRID_STEP_M, z: 0 };
    if (walkGridLineFree(makeWalkGrid(world), from, to)) everyStep(from, to, at => assert.ok(isPositionWalkable(at, world), `${clearanceM} m, ${gapM} m`));
  }
});

test("a line that is called free is walkable everywhere, and open ground is free", () => {
  const next = numbers(11);
  let free = 0;
  for (const seed of [5, 6]) {
    const world = crowdedWorld(seed, 0.25);
    const grid = makeWalkGrid(world);
    for (let index = 0; index < 1500; index += 1) {
      const from = { x: next(-9.5, 9.5), z: next(-9, 9) }, to = index % 5 === 0 ? { x: from.x, z: next(-9, 9) } : { x: next(-9.5, 9.5), z: next(-9, 9) };
      if (!walkGridLineFree(grid, from, to)) continue;
      free += 1;
      everyStep(from, to, at => assert.ok(isPositionWalkable(at, world), `${JSON.stringify(from)} to ${JSON.stringify(to)} at ${JSON.stringify(at)}`));
    }
  }
  assert.ok(free > 100, `only ${free} free lines`);
  const open = makeWalkGrid({ ...WORLD, width: 60, depth: 40, walls: [], obstacles: [], collisionGrid: undefined });
  assert.ok(walkGridLineFree(open, { x: -29, z: -19 }, { x: 29, z: 19 }));
  assert.equal(walkGridLineFree(open, { x: 0, z: 0 }, { x: 40, z: 0 }), false, "outside the map");
});

test("cars and locked rooms are laid over a copy, and the own car is left out", () => {
  const world = { ...WORLD, width: 20, depth: 20, walls: [], obstacles: [], collisionGrid: undefined };
  const grid = makeWalkGrid(world);
  const middle = Math.floor(grid.blocked.length / 2);
  const car = { x: 0, z: 0, width: 1, depth: 2, vehiclePropId: "car" };
  blockWalkGrid(grid, [car], world.playerRadius, "car");
  assert.equal(grid.blocked[middle], 0);
  blockWalkGrid(grid, [car], world.playerRadius);
  assert.equal(grid.blocked[middle], 1);
  assert.deepEqual(walkGridPosition(grid, middle), { x: 0, z: 0 });
  assert.equal(WALK_GRID_STEP_M, 0.25);
});
