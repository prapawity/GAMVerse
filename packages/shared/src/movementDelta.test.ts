import assert from "node:assert/strict";
import test from "node:test";
import { movementDelta, movePlayer, WORLD } from "./index.ts";

test("the shared movement delta matches unobstructed movement for axis, diagonal and partial intent", () => {
  for (const input of [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: -1 }, { x: 1, z: 1 }, { x: 0.25, z: -0.5 }]) {
    for (const deltaS of [0, 0.016, 0.025, 0.05]) {
      for (const speedMps of [6.3, 12.6]) {
        const delta = movementDelta(input, deltaS, speedMps);
        const inputLength = Math.hypot(input.x, input.z);
        assert.equal(delta.x, (input.x / inputLength) * Math.min(inputLength, 1) * speedMps * deltaS);
        assert.equal(delta.z, (input.z / inputLength) * Math.min(inputLength, 1) * speedMps * deltaS);
        const moved = movePlayer({ x: 0, z: 0 }, input, deltaS, { ...WORLD, movementSpeed: speedMps });
        assert.ok(Math.hypot(moved.x - delta.x, moved.z - delta.z) < 1e-12);
      }
    }
  }
});

test("idle or invalid intent remains still, including outside the world", () => {
  const outside = { x: WORLD.width, z: WORLD.depth };
  for (const input of [{ x: 0, z: 0 }, { x: NaN, z: 0 }, { x: Infinity, z: 0 }, { x: Number.MAX_VALUE, z: Number.MAX_VALUE }]) {
    assert.deepEqual(movementDelta(input, 0.05, 6.3), { x: 0, z: 0 });
    assert.deepEqual(movePlayer(outside, input, 0.05), outside);
    assert.notEqual(movePlayer(outside, input, 0.05), outside);
  }
});

test("zero-duration directed movement keeps the existing boundary clamp", () => {
  const outside = { x: WORLD.width, z: 0 };
  assert.deepEqual(movePlayer(outside, { x: 1, z: 0 }, 0), {
    x: WORLD.width / 2 - WORLD.playerRadius,
    z: 0,
  });
});
