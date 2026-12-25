import assert from "node:assert/strict";
import test from "node:test";
import { DIGITAL_SILENCE_PEAK, SILENCE_WARNING_MS, SilenceWatch } from "./silenceWatch";

const STEP_MS = 250;
/** The first moment at which the watch warns, or null. */
function warnsAt(watch: SilenceWatch, peak: number, fromMs: number, forMs: number): number | null {
  for (let at = fromMs; at <= fromMs + forMs; at += STEP_MS) if (watch.feed(peak, at)) return at;
  return null;
}

test("digital silence warns after five seconds, a quiet room never does", () => {
  assert.equal(warnsAt(new SilenceWatch(), 0, 0, 20_000), SILENCE_WARNING_MS);
  assert.equal(warnsAt(new SilenceWatch(), DIGITAL_SILENCE_PEAK * 2, 0, 600_000), null);
});

test("a microphone that falls silent later is noticed too, and sound ends the warning at once", () => {
  const watch = new SilenceWatch();
  assert.equal(warnsAt(watch, 0.1, 0, 60_000), null);
  assert.equal(warnsAt(watch, 0, 60_250, 20_000), 60_250 + SILENCE_WARNING_MS);
  assert.equal(watch.feed(0.1, 70_000), false);
});

test("one sound in between starts the time again", () => {
  const watch = new SilenceWatch();
  assert.equal(warnsAt(watch, 0, 0, 4_500), null);
  watch.feed(0.1, 4_750);
  assert.equal(warnsAt(watch, 0, 5_000, 4_500), null);
});

test("a microphone that is silent whenever nobody speaks is reported less and less often", () => {
  const watch = new SilenceWatch();
  assert.equal(warnsAt(watch, 0, 0, 60_000), 5_000);
  watch.feed(0.1, 10_000);
  assert.equal(warnsAt(watch, 0, 10_250, 60_000), 20_250);
  watch.feed(0.1, 30_000);
  assert.equal(warnsAt(watch, 0, 30_250, 60_000), 50_250);
});

test("time in which the microphone was off or taken away does not count", () => {
  const watch = new SilenceWatch();
  assert.equal(warnsAt(watch, 0, 0, 4_750), null);
  watch.pause();
  assert.equal(warnsAt(watch, 0, 5_000, 4_750), null);
});
