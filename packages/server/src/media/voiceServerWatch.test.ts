import assert from "node:assert/strict";
import test from "node:test";
import { JOIN_COUNTS_LOOK_MS, JoinGapWatch, readJoinCounts, VoiceServerWatch } from "./voiceServerWatch.js";

test("the voice server is ready, or unavailable since the first look without an answer", async () => {
  let up = true, nowMs = 1_000; const watch = new VoiceServerWatch(async () => { if (!up) throw new Error("refused"); }, () => nowMs);
  assert.equal(watch.word(), "unknown");
  await watch.look(); assert.equal(watch.word(), "ready");
  up = false; nowMs = 5_000; await watch.look(); nowMs = 9_000; await watch.look();
  assert.equal(watch.word(), "unavailable"); assert.deepEqual(watch.current(), { answers: false, silentSinceMs: 5_000 });
  up = true; await watch.look(); assert.deepEqual(watch.current(), { answers: true, silentSinceMs: null });
});

test("LiveKit's counters are added up over all their labels, rtc_connected is not used", () => {
  const line = (state: string, count: number, node = "a") => `livekit_participant_join_total{node_id="${node}",node_type="SERVER",state="${state}"} ${count}`;
  assert.deepEqual(readJoinCounts([line("rtc_init", 7), line("rtc_init", 2, "b"), line("rtc_connected", 9), line("rtc_active", 6), "other 3"].join("\n")), { tried: 9, worked: 6 });
  assert.deepEqual(readJoinCounts(""), { tried: 0, worked: 0 });
});

test("a gap is reported once when five people more tried than got voice", () => {
  const watch = new JoinGapWatch(); let atMs = 0; const look = (tried: number, worked: number) => watch.read({ tried, worked }, atMs += JOIN_COUNTS_LOOK_MS);
  assert.equal(look(100, 90), null, "what was before the first look does not count");
  assert.equal(look(104, 90), null); assert.equal(look(105, 90), null, "the fifth may still be on the way");
  assert.equal(look(105, 90), 5); assert.equal(look(105, 90), null, "said once");
});

test("a rush of people who all get voice, slow failures over a day, and a restart are no gap", () => {
  const rush = new JoinGapWatch(); rush.read({ tried: 0, worked: 0 }, 0);
  assert.equal(rush.read({ tried: 40, worked: 10 }, JOIN_COUNTS_LOOK_MS), null); assert.equal(rush.read({ tried: 40, worked: 40 }, 2 * JOIN_COUNTS_LOOK_MS), null);
  const slow = new JoinGapWatch(); for (let minute = 0; minute < 600; minute++) assert.equal(slow.read({ tried: Math.floor(minute / 5), worked: 0 }, minute * JOIN_COUNTS_LOOK_MS), null);
  const restarted = new JoinGapWatch(); restarted.read({ tried: 500, worked: 490 }, 0); assert.equal(restarted.read({ tried: 3, worked: 1 }, JOIN_COUNTS_LOOK_MS), null);
});
