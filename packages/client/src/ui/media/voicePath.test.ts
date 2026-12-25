import assert from "node:assert/strict";
import test from "node:test";
import { PATH_CHECK_HELD_UP_MS, PATH_CHECK_INTERVAL_MS, PATH_DOUBT_CHECK_INTERVAL_MS, VoicePathSilence, VoicePathWatch } from "./voicePath";
import { VOICE_SILENT_LIMIT_MS } from "./voiceRoomLine";

/** The same chances in every run. */
function dice(seed: number) { let state = seed; return () => { state = (state * 1_103_515_245 + 12_345) % 2_147_483_648; return state / 2_147_483_648; }; }

test("silence is counted from the last thing that arrived", () => {
  const silence = new VoicePathSilence();
  assert.equal(silence.note(10, 0), 0); assert.equal(silence.note(11, 500), 0);
  assert.equal(silence.note(11, 1_000), 500); assert.equal(silence.note(11, 1_200), 700); assert.equal(silence.note(null, 1_400), 900, "numbers that cannot be read are no sign of life");
  assert.equal(silence.note(12, 1_600), 0);
});

test("a page that was held up itself does not blame the line", () => {
  const silence = new VoicePathSilence(); silence.note(10, 0);
  assert.equal(silence.note(10, PATH_CHECK_HELD_UP_MS), 0);
  assert.equal(silence.note(10, PATH_CHECK_HELD_UP_MS + 500), 500, "from then on it counts again");
});

test("a line that loses every fifth packet for ten minutes is never called dead, a dead one is", () => {
  const random = dice(7), silence = new VoicePathSilence(); let received = 0, longestMs = 0, nowMs = 0;
  // Nobody talks: only the answers to the questions of the watch arrive, one question for each check.
  for (; nowMs < 600_000; nowMs += PATH_DOUBT_CHECK_INTERVAL_MS) { for (let question = 0; question < 2; question++) if (random() > 0.2 && random() > 0.2) received++; longestMs = Math.max(longestMs, silence.note(received, nowMs)); }
  assert.ok(longestMs < VOICE_SILENT_LIMIT_MS, `${longestMs} ms`);
  for (const endMs = nowMs + VOICE_SILENT_LIMIT_MS; nowMs < endMs; nowMs += PATH_DOUBT_CHECK_INTERVAL_MS) longestMs = silence.note(received, nowMs);
  assert.ok(longestMs >= VOICE_SILENT_LIMIT_MS - PATH_DOUBT_CHECK_INTERVAL_MS);
});

test("the watch asks for a sign of life before it doubts, looks more often then, and stops when told", async () => {
  let received = 1, asked = 0, nowMs = 0; const waits: number[] = [], heard: number[] = [], proofs: boolean[] = [], timers: (() => void)[] = [];
  const watch = new VoicePathWatch({ received: async () => received, ask: () => { asked++; } }, (silentMs, proven) => { heard.push(silentMs); proofs.push(proven); },
    (callback, delayMs) => { waits.push(delayMs); timers.push(callback); return () => { timers.splice(timers.indexOf(callback), 1); }; }, () => nowMs);
  const settle = async () => { for (let turn = 0; turn < 5; turn++) await Promise.resolve(); };
  const pass = async (ms: number) => { nowMs += ms; timers.shift()!(); await settle(); };
  watch.start(); await settle(); await pass(100); assert.deepEqual(proofs, [false, false], "nothing has arrived yet"); received++; await pass(100); assert.equal(proofs.at(-1), true); asked = 0; received++; await pass(500); assert.equal(asked, 0); assert.equal(waits.at(-1), PATH_CHECK_INTERVAL_MS);
  await pass(500); assert.equal(asked, 1); assert.equal(waits.at(-1), PATH_DOUBT_CHECK_INTERVAL_MS); assert.equal(heard.at(-1), 500);
  watch.hurry(); await settle(); assert.equal(timers.length, 1, "one check at a time");
  const said = heard.length; timers.shift()!(); watch.stop(); await settle(); assert.equal(heard.length, said); assert.equal(timers.length, 0);
});
