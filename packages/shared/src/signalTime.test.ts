import assert from "node:assert/strict";
import test from "node:test";
import { isSignalTime } from "./signalTime.js";
test("signal time accepts precise finite server timestamps and rejects malformed values", () => {
  for (const nowMs of [0, 1_800_000_000_123, 123.5]) assert.equal(isSignalTime({ nowMs }), true);
  for (const value of [null, {}, 0, { nowMs: "123" }, { nowMs: NaN }, { nowMs: Infinity }, { nowMs: -1 }])
    assert.equal(isSignalTime(value), false);
});
