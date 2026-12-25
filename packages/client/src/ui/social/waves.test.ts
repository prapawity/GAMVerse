import assert from "node:assert/strict";
import test from "node:test";
import { readWave, shownWaves, storedWaves, waveAnswerText, withWave, type Wave } from "./waves.js";

const wave = (senderUsername: string, at = 1): Wave => ({ senderUsername, senderSessionId: `session-${senderUsername}`, senderName: senderUsername.toUpperCase(), at });

test("a wave to somebody busy waits and is shown when the status ends", () => {
  const waves = withWave([], wave("ann"));
  assert.deepEqual(shownWaves(waves, true), { shown: [], more: 0 });
  assert.deepEqual(shownWaves(waves, false).shown.map((item) => item.senderName), ["ANN"]);
});

test("it also waits through a reload, and a wave of last month is gone", () => {
  const values = new Map<string, string>(), now = Date.UTC(2026, 11, 25);
  const place = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }, removeItem: (key: string) => { values.delete(key); } };
  storedWaves("o", "me", place).write([wave("old", now - 30 * 86_400_000), wave("ann", now - 60_000)]);
  assert.deepEqual(storedWaves("o", "me", place).read(now).map((item) => item.senderUsername), ["ann"]);
  assert.deepEqual(storedWaves("o", "you", place).read(now), []);
  storedWaves("o", "me", place).write([]);
  assert.equal(values.size, 0);
  assert.deepEqual(storedWaves("o", "me", { ...place, getItem: () => "{broken" }).read(now), []);
});

test("each person stands there once, the newest first, and the rest are counted", () => {
  const waves = ["ann", "ben", "cat", "dan", "ann"].reduce<Wave[]>((all, name, index) => withWave(all, wave(name, index)), []);
  assert.deepEqual(waves.map((item) => item.senderUsername), ["ben", "cat", "dan", "ann"]);
  assert.deepEqual([shownWaves(waves, false).shown.map((item) => item.senderUsername), shownWaves(waves, false).more], [["ann", "dan", "cat"], 1]);
});

test("the sender reads the truth", () => {
  assert.equal(waveAnswerText({ status: "waiting", targetName: "Ben" }), "Ben is busy and will see your wave later.");
  assert.equal(waveAnswerText({ status: "sent", targetName: "Ben" }), "Your wave reached Ben.");
  assert.match(waveAnswerText({ status: "not-here", targetName: null })!, /did not arrive/);
  assert.equal(waveAnswerText({ status: "something new" }), null);
  assert.equal(readWave({ senderSessionId: "s", senderName: "Ann" }, 5)?.senderUsername, "s", "an older server sends no username");
  assert.equal(readWave({ senderName: "Ann" }, 5), null);
});
