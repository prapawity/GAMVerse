import assert from "node:assert/strict";
import test from "node:test";
import { travelSpeedMps } from "./travelSpeed.js";
test("horse and Shift travel at exactly twice walking speed, vehicles keep their own speed", () => {
  const walk = travelSpeedMps(4, false, false);
  assert.equal(travelSpeedMps(4, false, true), walk * 2);
  assert.equal(travelSpeedMps(4, true, true), travelSpeedMps(4, true, false));
  assert.equal(travelSpeedMps(4, false, true, 9), 9);
  assert.equal(travelSpeedMps(4, false, false, undefined, true), walk * 2);
  assert.equal(travelSpeedMps(4, true, false, undefined, true), travelSpeedMps(4, true, false));
  assert.equal(travelSpeedMps(4, false, true, undefined, true), walk * 2);
});
