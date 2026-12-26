import assert from "node:assert/strict";
import test from "node:test";
import { createNoiseReductionControls, noiseResultsStatus, noiseResultStatus, readNoiseReductionPreference, saveNoiseReductionPreference, type NoiseReductionStatus } from "./noiseReductionControl.js";
import type { NoiseReductionResult } from "../../audio/noiseFilter.js";

type Track = { id: string };
type Room = { localParticipant: { audioTrackPublications: Map<string, { source: unknown; audioTrack?: Track }> } };
const pending = <T>() => { let resolve!: (value: T) => void, reject!: (cause: unknown) => void; const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
const room = (publications: { source: unknown; audioTrack?: Track }[] = []): Room => ({ localParticipant: { audioTrackPublications: new Map(publications.map((value, index) => [String(index), value])) } });
function setup() {
  const enabled = { current: true }, statuses: NoiseReductionStatus[] = [], calls: { track: Track; enabled: boolean; result: ReturnType<typeof pending<NoiseReductionResult>> }[] = [], warnings: unknown[][] = [];
  let rooms: (Room | null)[] = [];
  const controls = createNoiseReductionControls<Track, Room>({ rooms: () => rooms, enabled, status: value => { statuses.push(value); },
    setNoise: (track, requested) => { const result = pending<NoiseReductionResult>(); calls.push({ track, enabled: requested, result }); return result.promise; }, warn: (...args) => { warnings.push(args); } });
  return { controls, enabled, statuses, calls, warnings, rooms: (next: (Room | null)[]) => { rooms = next; } };
}
test("noise status gives current disable priority and unsupported bulk results priority over enabled siblings", () => {
  assert.equal(noiseResultStatus(false, { supported: false, enabled: true }), "disabled");
  assert.equal(noiseResultStatus(true, { supported: false, enabled: true }), "fallback");
  assert.equal(noiseResultStatus(true, { supported: true, enabled: true }), "enabled");
  assert.equal(noiseResultStatus(true, { supported: true, enabled: false }), "checking");
  assert.equal(noiseResultsStatus(true, [{ supported: true, enabled: true }, { supported: false, enabled: false }]), "fallback");
});
test("noise preference keeps its default and session behavior with corrupt or unavailable storage", () => {
  let value: string | null = null;
  const storage = { getItem: () => value, setItem: (_key: string, next: string) => { value = next; } };
  assert.equal(readNoiseReductionPreference(() => storage), true);
  saveNoiseReductionPreference(false, () => storage); assert.equal(readNoiseReductionPreference(() => storage), false);
  value = "unexpected"; assert.equal(readNoiseReductionPreference(() => storage), true);
  assert.equal(readNoiseReductionPreference(() => { throw new Error("blocked"); }), true);
  assert.doesNotThrow(() => saveNoiseReductionPreference(true, () => { throw new Error("blocked"); }));
});
test("individual microphone completions and failures from departed rooms do not change current status", async () => {
  for (const failure of [false, true]) {
    const work = setup(), current = room(); work.rooms([current]);
    const configuring = work.controls.configureNoiseReductionForTrack(current, { id: "mic" }); work.rooms([room()]);
    if (failure) work.calls[0]!.result.reject(new Error("old room")); else work.calls[0]!.result.resolve({ supported: true, enabled: true });
    await configuring; assert.deepEqual(work.statuses, ["checking"]); assert.equal(work.warnings.length, 0);
  }
});
test("individual results read the latest preference, including failures and lost-filter notifications", async () => {
  const work = setup(), current = room(); work.rooms([current]);
  const configuring = work.controls.configureNoiseReductionForTrack(current, { id: "mic" });
  work.enabled.current = false; work.calls[0]!.result.resolve({ supported: true, enabled: true }); await configuring;
  assert.deepEqual(work.statuses, ["checking", "disabled"]); assert.equal(work.calls[0]?.enabled, true);
  const failed = work.controls.configureNoiseReductionForTrack(current, { id: "mic" }); work.calls[1]!.result.reject(new Error("filter failed")); await failed;
  assert.equal(work.statuses.at(-1), "disabled"); assert.equal(work.warnings.length, 1);
  work.controls.reportNoiseReductionResult({ supported: false, enabled: false }); assert.equal(work.statuses.at(-1), "disabled");
});
test("bulk preference updates deduplicate microphone tracks and retain their existing completion policy", async () => {
  const work = setup(), mic = { id: "mic" }, ignored = { id: "share" };
  work.rooms([room([{ source: "MICROPHONE", audioTrack: mic }, { source: "screen_share_audio", audioTrack: ignored }]), null, room([{ source: "microphone", audioTrack: mic }])]);
  const applying = work.controls.applyNoiseReductionToActiveTracks(true);
  assert.equal(work.calls.length, 1); assert.equal(work.calls[0]?.track, mic);
  work.rooms([]); work.calls[0]!.result.resolve({ supported: true, enabled: true }); await applying;
  assert.deepEqual(work.statuses, ["checking", "enabled"]);
});
test("bulk failures and late preference changes select fallback or disabled without losing siblings", async () => {
  const work = setup(), first = { id: "one" }, second = { id: "two" }; work.rooms([room([{ source: "microphone", audioTrack: first }, { source: "microphone", audioTrack: second }])]);
  const applying = work.controls.applyNoiseReductionToActiveTracks(true);
  work.calls[0]!.result.reject(new Error("filter failed")); work.calls[1]!.result.resolve({ supported: true, enabled: true }); await applying;
  assert.equal(work.statuses.at(-1), "fallback"); assert.equal(work.warnings.length, 1);
  const later = work.controls.applyNoiseReductionToActiveTracks(true); work.enabled.current = false;
  work.calls[2]!.result.resolve({ supported: true, enabled: true }); work.calls[3]!.result.resolve({ supported: true, enabled: true }); await later;
  assert.equal(work.statuses.at(-1), "disabled");
});
test("without microphone tracks the requested setting decides the immediate status", async () => {
  const work = setup(); work.rooms([room([{ source: undefined, audioTrack: { id: "not-a-microphone-publication" } }])]);
  await work.controls.applyNoiseReductionToActiveTracks(true); assert.equal(work.statuses.at(-1), "unknown");
  await work.controls.applyNoiseReductionToActiveTracks(false); assert.equal(work.statuses.at(-1), "disabled"); assert.equal(work.calls.length, 0);
});
