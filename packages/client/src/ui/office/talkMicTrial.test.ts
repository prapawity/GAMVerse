import assert from "node:assert/strict";
import test from "node:test";
import type { MicrophoneInUse } from "../media/microphoneCare";
import type { TrialSource } from "./deviceTrial";
import { besideTalk } from "./talkMicTrial";

const track = (level: number) => ({ level, stops: 0, stop() { this.stops += 1; } });
type FakeTrack = ReturnType<typeof track>;
function talk(first: FakeTrack | null | "off") {
  let inUse = first; const opened: string[] = [], closed: number[] = [];
  const source = { openCamera: async () => { throw new Error("unused"); }, openMic: async (id: string) => { opened.push(id); return { readLevelPercent: () => 1, stop() {} }; } } as TrialSource;
  const trial = besideTalk(source, () => inUse === "off" ? null : { track: inUse } as unknown as MicrophoneInUse, (measured) => { const { level } = measured as unknown as FakeTrack; return { readLevelPercent: () => level, dispose: () => { closed.push(level); } }; });
  return { trial, opened, closed, use: (next: typeof inUse) => { inUse = next; } };
}

test("a mic that is on in a talk is not opened a second time, and the trial does not stop it", async () => {
  const mine = track(30), one = talk(mine), mic = await one.trial.openMic("desk");
  assert.deepEqual([one.opened, mic.readLevelPercent()], [[], 30]);
  mic.stop(); assert.deepEqual([one.closed, mine.stops], [[30], 0]);
});

test("the level follows the talk to another mic, also over the moment without any", async () => {
  const one = talk(track(30)), mic = await one.trial.openMic("desk");
  one.use(null); assert.equal(mic.readLevelPercent(), 0);
  one.use(track(50)); assert.deepEqual([mic.readLevelPercent(), one.closed, one.opened], [50, [30], []]);
});

test("without a mic in a talk the trial opens its own", async () => {
  const one = talk("off"); await one.trial.openMic("desk"); assert.deepEqual(one.opened, ["desk"]);
});
