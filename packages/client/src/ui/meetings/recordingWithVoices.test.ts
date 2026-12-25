import assert from "node:assert/strict";
import test from "node:test";
import type { LocalCapture, LocalCaptureEvents, LocalCaptureResult } from "./localCapture.js";
import { captureWithVoices } from "./recordingWithVoices.js";

const joined = { name: "joined" } as unknown as MediaStream;
function setup() {
  const did: string[] = [];
  return { did, sound: { stream: joined, close: () => { did.push("sound closed"); } }, events: { ending: () => { did.push("ending"); }, finished: () => { did.push("saved"); } } as LocalCaptureEvents };
}

test("the recorder gets the joined sound, which is closed before the file is saved", () => {
  const { did, sound, events } = setup();
  let given: { stream: MediaStream; events: LocalCaptureEvents } | undefined;
  captureWithVoices(sound, "video/webm", events, (stream, all) => { given = { stream, events: all }; return {} as LocalCapture; });
  assert.equal(given!.stream, joined);
  assert.deepEqual(did, []);
  given!.events.ending();
  given!.events.finished({} as LocalCaptureResult);
  assert.deepEqual(did, ["ending", "sound closed", "saved"]);
});

test("a recording that cannot start leaves no sound open", () => {
  const { did, sound, events } = setup();
  assert.throws(() => captureWithVoices(sound, "video/webm", events, () => { throw new Error("no recorder"); }), /no recorder/);
  assert.deepEqual(did, ["sound closed"]);
});
