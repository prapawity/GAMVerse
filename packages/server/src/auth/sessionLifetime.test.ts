import assert from "node:assert/strict";
import test from "node:test";
import { extendedSessionEnd, SESSION_IDLE_MS, SESSION_MAX_MS } from "./sessionLifetime.js";

const DAY = 24 * 60 * 60 * 1000;

test("a session with one day left, used now, lives seven more days", () => {
  assert.equal(extendedSessionEnd(0, 7 * DAY, 6 * DAY)?.getTime(), 6 * DAY + SESSION_IDLE_MS);
});

test("a fresh or just extended session is not written again the same day", () => {
  assert.equal(extendedSessionEnd(0, 7 * DAY, 0), null);
  assert.equal(extendedSessionEnd(0, 7 * DAY, DAY - 1), null);
  assert.notEqual(extendedSessionEnd(0, 7 * DAY, DAY), null);
});

test("somebody who works every day stays signed in for 90 days and not longer", () => {
  let end = SESSION_IDLE_MS, writes = 0;
  for (let now = 0; now < SESSION_MAX_MS; now += DAY / 4) {
    assert.ok(now < end, "the session ended while it was in use");
    const next = extendedSessionEnd(0, end, now);
    if (next) { end = next.getTime(); writes += 1; }
  }
  assert.ok(end <= SESSION_MAX_MS);
  assert.ok(writes <= 90);
});
