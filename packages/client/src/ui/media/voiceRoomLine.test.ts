import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { RoomEvent } from "livekit-client";
import { VOICE_LIBRARY_REJOIN_LIMIT_MS, VOICE_LIBRARY_RESUME_LIMIT_MS, VOICE_SILENT_LIMIT_MS, VOICE_SILENT_WITHOUT_SIGNAL_LIMIT_MS, VoiceRoomLine } from "./voiceRoomLine";

const STEP_MS = 50;
function fixture(context: TestContext) {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let nowMs = 0, flows = true, received = 0; context.mock.method(performance, "now", () => nowMs);
  const handlers = new Map<string, () => void>(); const said: [number, string][] = []; let sinceMs = 0;
  const line = new VoiceRoomLine({ on: (event: string, handler: () => void) => handlers.set(event, handler), off: (event: string) => handlers.delete(event) }, RoomEvent,
    { received: async () => received, ask() {} }, { works: works => said.push([nowMs - sinceMs, works ? "works" : "silent"]), steady() {}, lost: () => { said.push([nowMs - sinceMs, "lost"]); line.close(); } });
  const pass = async (ms: number) => { for (let left = ms; left > 0; left -= STEP_MS) { nowMs += STEP_MS; if (flows) received++; context.mock.timers.tick(STEP_MS); for (let turn = 0; turn < 6; turn++) await Promise.resolve(); } };
  const join = () => { line.joined(); assert.deepEqual(said.splice(0), [[0, "works"]], "the library has just opened the way for the sound"); };
  return { join, said, pass, handlers, say: (event: RoomEvent) => handlers.get(event)?.(), flow: (on: boolean) => { flows = on; sinceMs = nowMs; } };
}

test("a dead way for the sound is noticed within 2 s, while the library still believes that all is well", async context => {
  const f = fixture(context); f.join(); await f.pass(10_000); assert.equal(f.said.length, 0);
  f.flow(false); await f.pass(5_000);
  assert.deepEqual(f.said.map(([, what]) => what), ["silent", "lost"]);
  assert.ok(f.said[0]![0] <= VOICE_SILENT_LIMIT_MS + 500, `${f.said[0]![0]} ms`);
  assert.equal(f.handlers.size, 0, "a closed line listens to nothing");
});

test("a lost signal line says nothing as long as sound gets through", async context => {
  const f = fixture(context); f.join(); await f.pass(1_000); f.say(RoomEvent.SignalReconnecting); await f.pass(10_000); assert.equal(f.said.length, 0);
  f.say(RoomEvent.Reconnected); assert.deepEqual(f.said.map(([, what]) => what), ["works"]);
});

test("without signal and without sound the page says so within a second, and the library gets a moment to repair it", async context => {
  const f = fixture(context); f.join(); await f.pass(1_000); f.flow(false); f.say(RoomEvent.SignalReconnecting); await f.pass(1_100);
  assert.deepEqual(f.said.map(([, what]) => what), ["silent"]); assert.ok(f.said[0]![0] <= VOICE_SILENT_WITHOUT_SIGNAL_LIMIT_MS + 250, `${f.said[0]![0]} ms`);
  f.flow(true); f.say(RoomEvent.Reconnected); await f.pass(3_000); assert.deepEqual(f.said.map(([, what]) => what), ["silent", "works"]);
  f.flow(false); f.say(RoomEvent.SignalReconnecting); await f.pass(3_000);
  assert.equal(f.said.at(-1)![1], "lost"); assert.ok(f.said.at(-1)![0] >= VOICE_LIBRARY_RESUME_LIMIT_MS - 250 && f.said.at(-1)![0] <= VOICE_LIBRARY_RESUME_LIMIT_MS + 500);
});

test("when the library builds the room new it is silent at once, and we join ourselves when that takes too long", async context => {
  const f = fixture(context); f.join(); f.say(RoomEvent.Reconnecting); f.say(RoomEvent.Reconnecting); assert.deepEqual(f.said, [[0, "silent"]]);
  f.say(RoomEvent.Reconnected); await f.pass(5_000); assert.deepEqual(f.said.map(([, what]) => what), ["silent", "works"]);
  f.flow(true); f.say(RoomEvent.Reconnecting); await f.pass(5_000); assert.deepEqual(f.said.slice(2), [[0, "silent"], [VOICE_LIBRARY_REJOIN_LIMIT_MS, "lost"]]);
});

test("when the library is content but nothing arrives yet, the page still says that nobody hears", async context => {
  const f = fixture(context); f.join(); await f.pass(1_000); f.flow(false); f.say(RoomEvent.Reconnecting); await f.pass(1_000); f.say(RoomEvent.Reconnected); await f.pass(700);
  assert.deepEqual(f.said.map(([, what]) => what), ["silent"]); f.flow(true); await f.pass(300); assert.deepEqual(f.said.map(([, what]) => what), ["silent", "works"]);
});
