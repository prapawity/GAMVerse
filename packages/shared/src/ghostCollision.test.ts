import assert from "node:assert/strict";
import test from "node:test";
import { CAMPUS_WORLD, campusWorldFromConfig, isPositionWalkable, makeBlockerGrid, movePlayer, type WorldConfig } from "./index.js";
import { ghostCollisionWorld } from "./ghostCollision.js";

test("ghost collision removes prop and car blockers but keeps every wall blocker", () => {
  const world: WorldConfig = {
    ...CAMPUS_WORLD,
    width: 20,
    depth: 20,
    walls: [{ x: 0, z: 0, width: 0.5, depth: 8 }],
    obstacles: [
      { x: 5, z: 0, width: 1, depth: 2 },
      { x: -5, z: 0, width: 2, depth: 3 },
    ],
    collisionGrid: undefined,
  };
  const ghostWorld = ghostCollisionWorld(world);

  assert.equal(isPositionWalkable({ x: 0, z: 0 }, ghostWorld), false);
  assert.equal(isPositionWalkable({ x: 5, z: 0 }, ghostWorld), true);
  assert.equal(isPositionWalkable({ x: -5, z: 0 }, ghostWorld), true);
  assert.ok(movePlayer({ x: -2, z: 0 }, { x: 1, z: 0 }, 1, ghostWorld).x < 0);
  assert.ok(movePlayer({ x: 3.5, z: 0 }, { x: 1, z: 0 }, 0.8, ghostWorld).x > 6);
});

test("ghost collision keeps map walls solid while passing through furniture", () => {
  const world = campusWorldFromConfig({
    version: 1,
    layout: {
      version: 1,
      props: [{ id: "desk", asset: "vx-desk-computer-oak", x: 5, z: 0, rotation: 0, collision: true }],
      zones: [],
      walls: [{ id: "room-wall", axis: "horizontal", x: 0, z: 5, length: 8, thickness: 0.5, height: 3 }],
      doors: [],
    },
  });
  const ghostWorld = ghostCollisionWorld(world);

  assert.equal(isPositionWalkable({ x: 0, z: 5 }, ghostWorld), false);
  assert.equal(isPositionWalkable({ x: 5, z: 0 }, ghostWorld), true);
});

test("ghost collision omits dynamic vehicle blockers while preserving static walls", () => {
  const world: WorldConfig = {
    ...CAMPUS_WORLD,
    width: 20,
    depth: 20,
    walls: [{ x: -5, z: 0, width: 1, depth: 4 }],
    obstacles: [],
    collisionGrid: makeBlockerGrid([{ x: -5, z: 0, width: 1, depth: 4 }]),
    dynamicCollisionGrid: makeBlockerGrid([{ x: 5, z: 0, width: 2, depth: 4, vehiclePropId: "car" }]),
  };
  const ghostWorld = ghostCollisionWorld(world);
  assert.equal(isPositionWalkable({ x: -5, z: 0 }, ghostWorld), false);
  assert.equal(isPositionWalkable({ x: 5, z: 0 }, ghostWorld), true);
});
