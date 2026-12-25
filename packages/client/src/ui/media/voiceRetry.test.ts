import assert from "node:assert/strict";
import test from "node:test";
import { leftInTime, VOICE_RETRY_NO_ANSWER_DELAY_MS, VOICE_RETRY_NO_ANSWER_TRIES, VOICE_RETRY_BASE_MS, VOICE_RETRY_LONG_OUTAGE_DELAY_MS, VOICE_RETRY_LONG_OUTAGE_TRIES, VOICE_RETRY_MAX_DELAY_MS, VOICE_TEARDOWN_LIMIT_MS, VOICE_TICKET_LIMIT_MS, voiceRetryDelayMs, voiceTicketLimitMs } from "./voiceRetry";

test("the wait between two tries stays short for more than a minute, so that sound is back soon after the network is", () => {
  assert.equal(voiceRetryDelayMs(0, 0.5), VOICE_RETRY_BASE_MS);
  let waitedMs = 0;
  for (let tries = 0; tries < VOICE_RETRY_LONG_OUTAGE_TRIES; tries++) { const delayMs = voiceRetryDelayMs(tries, 1); assert.ok(delayMs <= VOICE_RETRY_MAX_DELAY_MS * 1.3); waitedMs += voiceRetryDelayMs(tries, 0.5); }
  assert.ok(waitedMs > 60_000);
  assert.equal(voiceRetryDelayMs(VOICE_RETRY_LONG_OUTAGE_TRIES, 0.5), VOICE_RETRY_LONG_OUTAGE_DELAY_MS, "a long outage is asked about rarely");
  assert.ok(voiceRetryDelayMs(3, 0) < voiceRetryDelayMs(3, 1), "100 browsers do not come together");
});

test("a voice server that stays away is asked less often than a line that may be back any moment, and still within 5 s", () => {
  assert.equal(voiceRetryDelayMs(VOICE_RETRY_NO_ANSWER_TRIES - 1, 0.5, "noAnswer"), VOICE_RETRY_MAX_DELAY_MS, "a short restart is over soon");
  assert.equal(voiceRetryDelayMs(VOICE_RETRY_NO_ANSWER_TRIES, 0.5, "noAnswer"), VOICE_RETRY_NO_ANSWER_DELAY_MS); assert.ok(voiceRetryDelayMs(VOICE_RETRY_NO_ANSWER_TRIES, 1, "noAnswer") < 5_000);
  assert.equal(voiceRetryDelayMs(VOICE_RETRY_NO_ANSWER_TRIES, 0.5, "line"), VOICE_RETRY_MAX_DELAY_MS);
});

test("a ticket request on a dead line is given up soon, and every third try has time for a slow line", () => {
  assert.deepEqual([0, 1, 3, 4].map(voiceTicketLimitMs), [VOICE_TICKET_LIMIT_MS, VOICE_TICKET_LIMIT_MS, VOICE_TICKET_LIMIT_MS, VOICE_TICKET_LIMIT_MS]);
  assert.ok(voiceTicketLimitMs(2) > VOICE_TICKET_LIMIT_MS);
});

test("a room that never finishes leaving holds up the next one only for the limit", async () => {
  const timers: { callback: () => void; delayMs: number }[] = []; let left = false;
  const waiting = leftInTime(new Promise(() => {}), (callback, delayMs) => { timers.push({ callback, delayMs }); return () => {}; }).then(() => { left = true; });
  await Promise.resolve(); assert.equal(left, false); assert.equal(timers[0]!.delayMs, VOICE_TEARDOWN_LIMIT_MS);
  timers[0]!.callback(); await waiting; assert.equal(left, true);
  await assert.rejects(leftInTime(Promise.reject(new Error("no")), () => () => {}));
});
