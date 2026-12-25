import assert from "node:assert/strict";
import test from "node:test";
import { journeySpeedMps, routeLengthM } from "./journeySpeed.js";

const USUAL_MPS = 6.3;
test("a short way is walked at the usual speed, a long one faster, and none too fast to be seen", () => {
  assert.equal(journeySpeedMps(USUAL_MPS, 20), USUAL_MPS);
  assert.ok(journeySpeedMps(USUAL_MPS, 80) > USUAL_MPS);
  assert.equal(80 / journeySpeedMps(USUAL_MPS, 80), 8, "a way of 80 m takes eight seconds");
  assert.equal(journeySpeedMps(USUAL_MPS, 5_000), USUAL_MPS * 2.5);
});
test("the length of a way counts every corner from where the person stands", () => {
  assert.equal(routeLengthM({ x: 0, z: 0 }, [{ x: 3, z: 4 }, { x: 3, z: 10 }]), 11);
  assert.equal(routeLengthM({ x: 0, z: 0 }, []), 0);
});
