import assert from "node:assert/strict";
import test from "node:test";
import { NOT_TRIED, trialListener, trialRuns, type TrialState } from "./trialState";

const refused = Object.assign(new Error("no"), { name: "NotAllowedError" }), missing = Object.assign(new Error("no"), { name: "NotFoundError" }), picture = {} as MediaStream;
function trial() {
  let now: TrialState = NOT_TRIED, opened = 0;
  const listener = trialListener({ change: (next) => { now = next(now); }, picture() {}, level() {}, opened: () => { opened += 1; } });
  return { ...listener, micOpen: (on: boolean) => listener.micOpen!(on), now: () => now, opened: () => opened };
}

test("each device has its own fault, by the one rule about devices", () => {
  const one = trial(); one.trying(true); one.failed("mic", refused); one.failed("camera", missing);
  assert.deepEqual(one.now(), { trying: true, micOpen: false, faults: { mic: "blocked", camera: "missing" }, tries: 1 });
  assert.equal(one.opened(), 0);
});

test("a fault stays while somebody checks again, until its own device works; the end of the trial clears all", () => {
  const one = trial(); one.trying(true); one.failed("mic", refused); one.failed("camera", refused);
  one.trying(true); one.picture(null); one.micOpen(false);
  assert.deepEqual([one.now().faults, one.now().tries], [{ mic: "blocked", camera: "blocked" }, 2]);
  one.picture(picture); assert.deepEqual(one.now().faults, { mic: "blocked", camera: null });
  one.micOpen(true); assert.deepEqual([one.now().faults, one.now().micOpen, one.opened()], [{ mic: null, camera: null }, true, 2]);
  one.failed("camera", refused); one.trying(false); assert.deepEqual(one.now().faults, { mic: null, camera: null });
});

test("with one device there is something to stop, with none there is not", () => {
  const one = trial(); assert.equal(trialRuns(one.now()), false);
  one.trying(true); one.failed("mic", refused); assert.equal(trialRuns(one.now()), true);
  one.failed("camera", refused); assert.equal(trialRuns(one.now()), false);
});
