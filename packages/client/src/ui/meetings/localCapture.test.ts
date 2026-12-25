import assert from "node:assert/strict";
import test from "node:test";
import { MAX_LOCAL_RECORDING_BYTES } from "./boundedRecordingBuffer";
import { LocalCapture, MAX_LOCAL_RECORDING_DURATION_MS, recordingFileName, recordingFormat, type LocalCaptureResult } from "./localCapture";

function fixture() {
  const recorder: any = { state: "inactive", start() { this.state = "recording"; }, pause() { this.state = "paused"; }, resume() { this.state = "recording"; }, stop() {
    this.state = "inactive"; queueMicrotask(() => { this.ondataavailable({ data: new Blob(["last"]) }); this.onstop(); });
  } };
  const results: LocalCaptureResult[] = []; let endings = 0; let stoppedTracks = 0; let limit: (() => void) | null = null; let limitMs = 0;
  const capture = new LocalCapture({ getTracks: () => [{ stop: () => { stoppedTracks++; } }] as never }, "video/webm", { ending: () => { endings++; }, finished: result => results.push(result) },
    { createRecorder: () => recorder, schedule: (callback, delayMs) => { limit = callback; limitMs = delayMs; return () => { limit = null; }; } });
  return { capture, recorder, results, endings: () => endings, stoppedTracks: () => stoppedTracks, reachDuration: () => { assert.equal(limitMs, MAX_LOCAL_RECORDING_DURATION_MS); limit?.(); }, hasLimit: () => limit !== null };
}
const settle = () => new Promise<void>(resolve => setImmediate(resolve));

test("ending a recording hands over everything that was captured, including the last slice", async () => {
  const f = fixture(); f.recorder.ondataavailable({ data: new Blob(["first "]) });
  f.capture.end(); f.capture.end(); await settle();
  assert.equal(f.results.length, 1);
  assert.deepEqual(f.results[0]!.completion, { kind: "download", reason: null });
  assert.equal(await f.results[0]!.blob.text(), "first last");
  assert.equal(f.stoppedTracks(), 1); assert.equal(f.hasLimit(), false);
});

test("a recording pauses while the office is out of reach, goes on afterwards, and is saved even when it ends paused", async () => {
  const f = fixture(); f.recorder.ondataavailable({ data: new Blob(["first "]) });
  f.capture.pause(); f.capture.pause(); assert.equal(f.recorder.state, "paused"); assert.equal(f.results.length, 0);
  f.capture.resume(); assert.equal(f.recorder.state, "recording");
  f.capture.pause(); f.capture.end(); await settle();
  assert.equal(await f.results[0]!.blob.text(), "first last");
  f.capture.resume(); assert.equal(f.recorder.state, "inactive", "an ended recording does not start again");
});

test("a browser failure saves what was captured so far", async () => {
  const f = fixture(); f.recorder.ondataavailable({ data: new Blob(["part "]) }); f.recorder.onerror(); await settle();
  assert.equal(f.endings(), 1); assert.equal(f.results[0]!.completion.kind, "download");
});

test("time and size limits end the recording once and are named", async () => {
  const time = fixture(); time.reachDuration(); await settle();
  assert.deepEqual(time.results[0]!.completion, { kind: "download", reason: "duration" }); assert.equal(time.endings(), 1);
  const size = fixture(); size.recorder.ondataavailable({ data: { size: MAX_LOCAL_RECORDING_BYTES + 1 } }); await settle();
  assert.deepEqual(size.results[0]!.completion, { kind: "failed" }); assert.equal(size.endings(), 1);
});

test("format and file name", () => {
  assert.equal(recordingFormat(type => type === "video/mp4"), "video/mp4"); assert.equal(recordingFormat(() => false), undefined);
  assert.equal(recordingFileName(" Our Office! ", "video/mp4", new Date(0)), "gamverse-meeting-Our-Office-1970-01-01T00-00-00-000Z.mp4");
  assert.match(recordingFileName("ห้อง", "video/webm"), /^gamverse-meeting-.*\.webm$/);
});
