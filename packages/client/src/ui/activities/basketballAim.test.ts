import test from "node:test";
import assert from "node:assert/strict";
import { basketballAim, shotMeter } from "./basketballAim";
import { BASKETBALL_CHARGE_MAX_MS, BASKETBALL_TIMING_ASSIST_MS } from "@gammyverse/shared";
test("basketball yaw preserves east and west facing", () => {
  const prop = { x: 0, z: 0, rotation: 0 };
  assert.ok(
    Math.abs(basketballAim({ x: 0, z: 0, rotation: Math.PI / 2 }, prop, undefined).yawRad - Math.PI / 2) < 1e-12,
  );
  assert.ok(
    Math.abs(basketballAim({ x: 0, z: 0, rotation: -Math.PI / 2 }, prop, undefined).yawRad + Math.PI / 2) < 1e-12,
  );
});
test("aim stays on the attacking hoop when backing up or moving sideways", () => {
  const prop = { x: 0, z: 0, rotation: 0 };
  assert.equal(basketballAim({ x: 1, z: 0, rotation: Math.PI }, prop, "blue").assisted, true);
  assert.equal(basketballAim({ x: 1, z: 0, rotation: 0 }, prop, "blue").yawRad, Math.atan2(-1, 10));
  assert.equal(basketballAim({ x: 0, z: 0, rotation: Math.PI / 2 }, prop, "orange").yawRad, -Math.PI);
  assert.equal(basketballAim({ x: 0, z: 0, rotation: 0 }, prop, "orange").assisted, true);
});
test("release cue matches both inclusive edges of server timing assistance", () => {
  const mid = BASKETBALL_CHARGE_MAX_MS / 2;
  const first = mid - BASKETBALL_TIMING_ASSIST_MS, last = mid + BASKETBALL_TIMING_ASSIST_MS;
  assert.equal(shotMeter(0.5, first - 1).cue, "hold");
  assert.equal(shotMeter(0.5, first).cue, "release");
  assert.equal(shotMeter(0.5, last).cue, "release");
  assert.equal(shotMeter(0.5, last + 1).cue, "late");
});
