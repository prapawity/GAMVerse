import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { RealtimeStop, STOP_EMPTY_MS, STOP_LIMIT_MS } from "./realtimeStop.js";

const STEP_MS = 100;
function stopWith(people: (atMs: number) => number) {
  mock.timers.enable({ apis: ["setInterval"] });
  mock.method(console, "info", () => {});
  let nowMs = 0;
  const exits: number[] = [];
  const stop = new RealtimeStop(() => people(nowMs), () => { exits.push(nowMs); }, () => nowMs);
  stop.begin(); stop.begin();
  for (let step = 0; step < 100 && !exits.length; step += 1) { nowMs += STEP_MS; mock.timers.tick(STEP_MS); }
  mock.timers.reset(); mock.restoreAll();
  return { stop, exits };
}

test("a person who came in late does not keep the stopped office open", () => {
  const { stop, exits } = stopWith(() => 1);
  assert.equal(stop.stopping, true);
  assert.deepEqual(exits, [STOP_LIMIT_MS]);
});

test("when nobody is connected the process ends soon, but a join on its way counts", () => {
  assert.ok(stopWith(() => 0).exits[0]! <= STOP_EMPTY_MS + STEP_MS);
  assert.ok(stopWith(atMs => atMs === 400 ? 1 : 0).exits[0]! >= 400 + STOP_EMPTY_MS);
});
