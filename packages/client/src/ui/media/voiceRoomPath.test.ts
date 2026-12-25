import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { ROOMS_WITHOUT_PROOF_LIMIT } from "./voicePath";
import { VOICE_RETRY_BASE_MS } from "./voiceRetry";
import { VOICE_SILENT_LIMIT_MS } from "./voiceRoomLine";
import { testClock, testVoice } from "./voiceTestOffice";
import type { VoiceTarget } from "./voiceTarget";

const MINUTE_MS = 60_000;
const target: VoiceTarget = { kind: "meeting", id: "room", officeId: "office", sessionKey: "entry" };
function joined(context: TestContext, received: () => number | null) {
  const clock = testClock(); context.mock.method(performance, "now", clock.nowMs);
  const voice = testVoice(clock, { received: async () => received(), ask() {} }); voice.session.setTarget(target);
  return { ...voice, clock };
}

test("a browser whose numbers cannot be read keeps its voice: nothing is left or joined again because of them", async context => {
  const f = joined(context, () => null); await f.clock.pass(MINUTE_MS);
  assert.equal(f.rooms.length, 1); assert.ok(f.shownMs() > MINUTE_MS - 1_000, `${f.shownMs()} ms`);
});

test("where nothing can be read the word of the library must do, also after a loss and after it has repaired the room", async context => {
  const f = joined(context, () => null); await f.clock.pass(1_000); f.room().emit("disconnected"); await f.clock.pass(2_000);
  assert.deepEqual([f.rooms.length, f.state().connected], [2, true]);
  f.room().emit("reconnecting"); await f.clock.pass(500); assert.equal(f.state().connected, false); f.room().emit("reconnected"); await f.clock.pass(500); assert.deepEqual([f.rooms.length, f.state().connected], [2, true]);
});

test("a browser whose numbers never move is noticed after a few rooms, and the library decides alone from then on", async context => {
  const f = joined(context, () => 5); await f.clock.pass(MINUTE_MS);
  assert.equal(f.rooms.length, ROOMS_WITHOUT_PROOF_LIMIT + 1); assert.equal(f.state().connected, true); assert.ok(f.shownMs() > MINUTE_MS - 10_000);
});

test("numbers that stop being readable are no reason to leave a room that works", async context => {
  let count: number | null = 0; const f = joined(context, () => count === null ? null : ++count); await f.clock.pass(5_000); count = null; await f.clock.pass(MINUTE_MS);
  assert.deepEqual([f.rooms.length, f.state().connected], [1, true]);
});

test("after a loss voice counts as working only when something arrives, and rooms that stay silent are joined more and more slowly", async context => {
  let count = 0, flows = true; const f = joined(context, () => flows ? ++count : count); await f.clock.pass(5_000); assert.equal(f.state().connected, true);
  flows = false; await f.clock.pass(VOICE_SILENT_LIMIT_MS + 600); const rooms = f.rooms.length, shownMs = f.shownMs(); assert.equal(f.state().connected, false);
  await f.clock.pass(20_000); assert.equal(f.shownMs(), shownMs, "never green while nobody hears"); assert.ok(f.rooms.length - rooms <= 7, `${f.rooms.length - rooms} joins in 20 s`);
  assert.deepEqual([f.state().reconnecting, f.state().busy], [true, true]);
  flows = true; await f.clock.pass(4_500); assert.deepEqual([f.state().connected, f.state().reconnecting, f.state().problem], [true, false, null]);
  // What has worked again starts anew: the next loss is repaired quickly.
  flows = false; await f.clock.pass(VOICE_SILENT_LIMIT_MS + 600); const before = f.rooms.length; flows = true; await f.clock.pass(VOICE_RETRY_BASE_MS); assert.equal(f.state().connected, true); assert.ok(f.rooms.length - before <= 1);
});
