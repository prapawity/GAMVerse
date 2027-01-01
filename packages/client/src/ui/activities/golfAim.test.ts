import test from "node:test";
import assert from "node:assert/strict";
import { puttDirection, puttMeter } from "./golfAim";

test("putt power pauses at full and assists only within the displayed window", () => {
  assert.equal(puttMeter(960, 0.5).release, 0.5);
  assert.equal(puttMeter(1200, 0.5).release, 0.6);
  assert.equal(puttMeter(5000, 0.5).power, 1);
  assert.equal(puttMeter(2000, 0.98).end, 1);
});
test("golf aims toward the cup from either end, with left and right fine adjustment", () => {
  const ball = { x: 0, z: 5 }, cup = { x: 0, z: -5 };
  assert.equal(puttDirection(ball, cup, 0), 0);
  assert.ok(puttDirection(ball, cup, -1) < 0);
  assert.ok(puttDirection(ball, cup, 1) > 0);
  assert.ok(Math.abs(puttDirection(cup, ball, 0)) === Math.PI);
});
