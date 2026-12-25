import assert from "node:assert/strict";
import test from "node:test";
import { DeviceTrial, shownLevel, type TrialListener, type TrialSource } from "./deviceTrial";
import { chosenDevice, deviceLists } from "./devices";

const DEVICES = { camera: "", mic: "", background: "off" } as const;
function trial(openCamera?: TrialSource["openCamera"]) {
  const stopped: string[] = [], said: string[] = [], listener: TrialListener = { trying: (on) => said.push(`trying ${on}`), picture: (stream) => said.push(stream ? "picture" : "no picture"), level: () => undefined, failed: (device) => said.push(`failed ${device}`) };
  const source: TrialSource = { openCamera: openCamera ?? (async () => ({ stream: {} as MediaStream, stop: () => { stopped.push("camera"); } })), openMic: async () => ({ readLevelPercent: () => 0, stop: () => { stopped.push("mic"); } }) };
  return { trial: new DeviceTrial(source, listener), stopped, said };
}

test("camera and mic are closed when the trial ends", async () => {
  const { trial: one, stopped, said } = trial();
  await one.start(DEVICES);
  assert.ok(said.includes("picture"));
  one.stop();
  assert.deepEqual(stopped.sort(), ["camera", "mic"]);
  assert.equal(said.at(-1), "trying false");
});

test("a camera that opens after the settings were closed is closed at once", async () => {
  let open!: (camera: { stream: MediaStream; stop(): void }) => void, closed = false;
  const { trial: one, said } = trial(() => new Promise((done) => { open = done; })), started = one.start(DEVICES);
  one.stop();
  open({ stream: {} as MediaStream, stop: () => { closed = true; } });
  await started;
  assert.equal(closed, true);
  assert.equal(said.includes("picture"), false);
});

test("choosing another device starts nothing by itself, and one device that fails leaves the other", async () => {
  const { trial: one, said, stopped } = trial(async () => { throw new Error("blocked"); });
  await one.again(DEVICES);
  assert.equal(said.length, 0);
  await one.start(DEVICES);
  assert.ok(said.includes("failed camera"));
  assert.deepEqual(stopped, []);
  one.stop();
});

test("the meter stays between nothing and full", () => assert.deepEqual([shownLevel(0), shownLevel(10_000)], [0, 1]));

test("devices without a name get a number, and a saved one that is gone gives way", () => {
  const found = [{ kind: "audioinput", deviceId: "a", label: "" }, { kind: "audioinput", deviceId: "b", label: "Desk mic" }, { kind: "audiooutput", deviceId: "c", label: "Box" }] as const, words = { camera: "Camera", mic: "Mic", speaker: "Speaker" };
  const lists = deviceLists(found, words, false);
  assert.deepEqual(lists.mics.map((one) => one.name), ["Mic 1", "Desk mic"]);
  assert.deepEqual(lists.speakers, [], "a browser that cannot switch the speaker offers no choice");
  assert.deepEqual([chosenDevice(lists.mics, "b"), chosenDevice(lists.mics, "gone"), chosenDevice([], "b")], ["b", "a", ""]);
});
