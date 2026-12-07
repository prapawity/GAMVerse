import test from "node:test";
import assert from "node:assert/strict";
import { ENGINE_LOOP_S, FOOTSTEP_LOOP_S, engineSamples, footstepSamples } from "./synthMovementSounds";

test("footsteps are two audible steps per loop with quiet gaps, within full scale", () => {
  const rate = 8000, s = footstepSamples(rate);
  assert.equal(s.length, FOOTSTEP_LOOP_S * rate);
  const peak = (a: number, b: number) => Math.max(...Array.from(s.subarray(a * rate, b * rate), Math.abs));
  assert.ok(peak(0, 0.05) > 0.05 && peak(0.5, 0.55) > 0.05, "a step at each half");
  assert.ok(peak(0.35, 0.49) < peak(0, 0.05) / 10, "quiet between steps");
  assert.ok(peak(0, 1) <= 1);
});

test("engine loop is seamless and within full scale", () => {
  const rate = 8000, s = engineSamples(rate);
  assert.equal(s.length, ENGINE_LOOP_S * rate);
  assert.ok(Math.max(...Array.from(s, Math.abs)) <= 1);
  assert.ok(Math.abs(s[0]! - s[s.length - 1]!) < 0.2, "end meets start");
});
