import assert from "node:assert/strict";
import test from "node:test";
import { PET_FOLLOW_DISTANCE_M, PET_KEEPS_M, petFollowSide, petFollowTarget, petSideBehind, stepPetToward } from "./petFollowPosition";

const OWNER = { x: 4, z: -2 };

test("a pet begins on the side its owner's session gives it, always the same distance away and never to the north", () => {
  assert.deepEqual([petFollowSide("session-123"), petFollowSide("session-124")].sort(), [-1, 1]);
  assert.equal(petFollowSide("session-123"), petFollowSide("session-123"));
  for (const side of [-1, 1] as const) {
    const { x, z } = petFollowTarget(OWNER, side);
    assert.equal(Math.sign(x - OWNER.x), side);
    assert.ok(z > OWNER.z);
    assert.ok(Math.abs(Math.hypot(x - OWNER.x, z - OWNER.z) - PET_FOLLOW_DISTANCE_M) < 1e-9);
  }
});

test("behind means west of somebody who goes east; north and south change nothing", () => {
  assert.deepEqual([petSideBehind(1, 0, 1), petSideBehind(-1, 0.3, -1), petSideBehind(0.1, 2, 1), petSideBehind(0, -2, -1)], [-1, 1, 1, -1]);
});

test("the way to the other side leads around the owner through the south", () => {
  const pet = petFollowTarget(OWNER, 1), target = petFollowTarget(OWNER, -1);
  let steps = 0;
  while (Math.hypot(pet.x - target.x, pet.z - target.z) > 1e-9 && steps < 200) {
    const { x, z } = pet;
    stepPetToward(pet, target, OWNER, 0.05);
    assert.ok(Math.hypot(pet.x - x, pet.z - z) <= 0.05 + 1e-9);
    assert.ok(Math.hypot(pet.x - OWNER.x, pet.z - OWNER.z) >= PET_KEEPS_M && pet.z > OWNER.z);
    steps += 1;
  }
  assert.ok(steps < 100, `${steps} steps`);
});

test("somebody who walks into a pet makes it step aside, even from exactly the same spot", () => {
  const pet = { ...OWNER };
  stepPetToward(pet, pet, OWNER, 0);
  assert.ok(Math.abs(Math.hypot(pet.x - OWNER.x, pet.z - OWNER.z) - PET_KEEPS_M) < 1e-9);
});
