import assert from "node:assert/strict";
import test from "node:test";
import { admittedTransportNotice, DOOR_POLICY, KNOCK_STATE, remainingAccessTime } from "./conversationAccessPresentation";

const NOW_MS = 1_000;
const THIRTY_SECONDS_MS = 30_000;
const TEN_MINUTES_MS = 600_000;
test("knock and lease countdowns include the explicit bounded policy and clamp at expiry", () => {
  assert.deepEqual(DOOR_POLICY, ["door.policy", { seconds: 30, minutes: 10 }]);
  assert.deepEqual(remainingAccessTime(NOW_MS + THIRTY_SECONDS_MS, NOW_MS, "knock"), ["door.secondsLeft", { count: 30 }]);
  assert.deepEqual(remainingAccessTime(NOW_MS + TEN_MINUTES_MS, NOW_MS, "guest"), ["door.minutesLeft", { count: 10 }]);
  assert.deepEqual(remainingAccessTime(NOW_MS, NOW_MS, "knock"), ["door.secondsLeft", { count: 0 }]);
  assert.deepEqual(remainingAccessTime(NOW_MS, NOW_MS + THIRTY_SECONDS_MS, "guest"), ["door.secondsLeft", { count: 0 }]);
});
test("revocation, expiration and decline have distinct non-admission outcomes", () => {
  assert.equal(new Set([KNOCK_STATE.revoked, KNOCK_STATE.expired, KNOCK_STATE.declined].map(([key]) => key)).size, 3);
});


test("unavailable private audio does not promise an active reconnect", () => {
  assert.deepEqual(admittedTransportNotice("admitted", "unavailable"), ["door.soundGone"]);
  assert.deepEqual(admittedTransportNotice("admitted", "rotating"), ["door.soundRenews"]);
  assert.equal(admittedTransportNotice("admitted", "ready"), null);
  assert.equal(admittedTransportNotice("blocked", "unavailable"), null);
});

test("a stale UI clock cannot display more than the policy duration after a fresh admission or knock", () => {
  const staleClockLagMs = 500;
  assert.deepEqual(remainingAccessTime(NOW_MS + TEN_MINUTES_MS, NOW_MS - staleClockLagMs, "guest"), ["door.minutesLeft", { count: 10 }]);
  assert.deepEqual(remainingAccessTime(NOW_MS + THIRTY_SECONDS_MS, NOW_MS - staleClockLagMs, "knock"), ["door.secondsLeft", { count: 30 }]);
  assert.deepEqual(remainingAccessTime(NOW_MS, NOW_MS + staleClockLagMs, "guest"), ["door.secondsLeft", { count: 0 }]);
});
