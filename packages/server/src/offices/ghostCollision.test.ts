import assert from "node:assert/strict";
import test from "node:test";
import { CAMPUS_WORLD, ghostCollisionWorld, movePlayer, type WorldConfig } from "@gammyverse/shared";
import { movementBlockedByProps } from "./ghostCollision.js";

test("prop hint detection catches a blocked walking step and ignores a wall-only block", () => {
  const propWorld: WorldConfig = {
    ...CAMPUS_WORLD,
    width: 20,
    depth: 20,
    walls: [],
    obstacles: [{ x: 0, z: 0, width: 1, depth: 4 }],
    collisionGrid: undefined,
  };
  const start = { x: -2, z: 0 };
  const intent = { x: 1, z: 0 };
  const normalStep = movePlayer(start, intent, 0.5, propWorld);
  const ghostStep = movePlayer(start, intent, 0.5, ghostCollisionWorld(propWorld));
  assert.equal(movementBlockedByProps(normalStep, ghostStep), true);

  const wallWorld = { ...propWorld, obstacles: [], walls: [{ x: 0, z: 0, width: 1, depth: 4 }] };
  const wallStep = movePlayer(start, intent, 0.5, wallWorld);
  const ghostWallStep = movePlayer(start, intent, 0.5, ghostCollisionWorld(wallWorld));
  assert.equal(movementBlockedByProps(wallStep, ghostWallStep), false);
});
