import assert from "node:assert/strict";
import test from "node:test";
import { CONNECTION_GRACE_MS } from "@gammyverse/shared";
import { VoiceHold } from "./voiceHold";

function fixture() {
  const timers: { callback: () => void; delayMs: number }[] = []; const states: boolean[] = []; let released = 0;
  const hold = new VoiceHold(held => states.push(held), (callback, delayMs) => { const timer = { callback, delayMs }; timers.push(timer); return () => { const index = timers.indexOf(timer); if (index >= 0) timers.splice(index, 1); }; });
  return { hold, timers, states, drop: () => hold.start(() => { released++; }), released: () => released };
}

test("voice is held for as long as the server keeps the person's place, then let go once", () => {
  const f = fixture(); f.drop();
  assert.equal(f.hold.held, true); assert.equal(f.released(), 0); assert.equal(f.timers[0]!.delayMs, CONNECTION_GRACE_MS);
  f.timers[0]!.callback();
  assert.equal(f.released(), 1); assert.equal(f.hold.held, false); assert.deepEqual(f.states, [true, false]); assert.equal(f.timers.length, 0);
});

test("a return in time lets nothing go, and failed attempts to return do not extend the time", () => {
  const f = fixture(); f.drop(); f.hold.end(); f.hold.end();
  assert.equal(f.timers.length, 0); assert.equal(f.released(), 0); assert.deepEqual(f.states, [true, false]);
  f.drop(); const first = f.timers[0]; f.drop(); f.drop();
  assert.deepEqual(f.timers, [first]); first!.callback(); assert.equal(f.released(), 1);
  f.drop(); assert.equal(f.timers.length, 0, "a period that ran out does not start again while the person is away"); assert.equal(f.hold.held, false);
  f.hold.end(); f.drop(); assert.equal(f.timers.length, 1, "after a return the next loss is held again");
});
