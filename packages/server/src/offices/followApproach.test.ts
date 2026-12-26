import assert from "node:assert/strict";
import test from "node:test";
import { PlayerState } from "@gammyverse/shared";
import { followApproachPoint } from "./followApproach.js";

test("coincident people get a deterministic nonzero approach point selected by follower id", () => {
  const follower = new PlayerState(),
    target = new PlayerState();
  follower.x = target.x = 3;
  follower.z = target.z = 4;
  const first = followApproachPoint("ann", follower, target, 0.4);
  assert.deepEqual(followApproachPoint("ann", follower, target, 0.4), first);
  assert.notDeepEqual(followApproachPoint("bob", follower, target, 0.4), first);
  assert.ok(Math.abs(Math.hypot(first.x - target.x, first.z - target.z) - 1.35) < 1e-9);
});
test("approach distance keeps the existing pedestrian and vehicle clearance", () => {
  const follower = new PlayerState(),
    target = new PlayerState();
  follower.x = 0;
  follower.z = target.z = 0;
  target.x = 10;
  assert.equal(followApproachPoint("ann", follower, target, 1).x, 8.55);
  follower.vehicleId = "test-car";
  assert.equal(followApproachPoint("ann", follower, target, 1).x, 8.15);
});
