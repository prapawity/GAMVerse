import { SessionMediaAccess } from "../media/sessionMediaAccess";
import assert from "node:assert/strict";
import test from "node:test";
import { DeviceTrial, shownLevel, type TrialListener, type TrialSource } from "./deviceTrial";
import { chosenDevice, deviceLists } from "./devices";

const DEVICES = { camera: "", mic: "", background: "off" } as const;
function trial(openCamera?: TrialSource["openCamera"], openMic?: TrialSource["openMic"], access?: SessionMediaAccess) {
  const stopped: string[] = [], said: string[] = [], listener: TrialListener = { trying: (on) => said.push(`trying ${on}`), picture: (stream) => said.push(stream ? "Camera" : "no picture"), micOpen: (on) => said.push(`mic ${on}`), level: () => undefined, failed: (device) => said.push(`failed ${device}`) };
  const source: TrialSource = { openCamera: openCamera ?? (async () => ({ stream: {} as MediaStream, stop: () => { stopped.push("camera"); } })), openMic: openMic ?? (async () => ({ readLevelPercent: () => 0, stop: () => { stopped.push("mic"); } })) };
  return { trial: new DeviceTrial(source, listener, access), stopped, said };
}

test("camera and mic are closed when the trial ends", async () => {
  const { trial: one, stopped, said } = trial();
  await one.start(DEVICES);
  assert.ok(said.includes("Camera"));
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
  assert.equal(said.includes("Camera"), false);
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

test("the mic counts as open only while it really is, also when the camera fails", async () => {
  const { trial: one, said } = trial(async () => { throw new Error("blocked"); });
  const last = () => said.filter((word) => word.startsWith("mic")).at(-1);
  await one.start(DEVICES);
  const during = last();
  one.stop();
  assert.deepEqual([during, last()], ["mic true", "mic false"]);
  const { trial: refused, said: heard } = trial(undefined, async () => { throw new Error("blocked"); });
  await refused.start(DEVICES);
  refused.stop();
  assert.ok(heard.includes("failed mic") && !heard.includes("mic true"));
});

test("the meter stays between nothing and full", () => assert.deepEqual([shownLevel(0), shownLevel(10_000)], [0, 1]));

test("devices without a name get a number, and a saved one that is gone gives way", () => {
  const found = [{ kind: "audioinput", deviceId: "a", label: "" }, { kind: "audioinput", deviceId: "b", label: "Desk mic" }, { kind: "audiooutput", deviceId: "c", label: "Box" }] as const, words = { camera: "Camera", mic: "Microphone", speaker: "Speaker" };
  const lists = deviceLists(found, words, false);
  assert.deepEqual(lists.mics.map((one) => one.name), ["Microphone 1", "Desk mic"]);
  assert.deepEqual(lists.speakers, [], "a browser that cannot switch the speaker offers no choice");
  assert.deepEqual([chosenDevice(lists.mics, "b"), chosenDevice(lists.mics, "gone"), chosenDevice([], "b")], ["b", "a", ""]);
});

test("the local device preview ends with the sign-in and never starts by itself on return", async () => {
  const access = new SessionMediaAccess();
  const { trial: preview, stopped, said } = trial(undefined, undefined, access);
  await preview.start(DEVICES);
  access.set(false);
  assert.deepEqual(stopped.sort(), ["camera", "mic"]);
  assert.equal(said.at(-1), "trying false");
  await preview.start(DEVICES);
  access.set(true);
  await preview.again(DEVICES);
  assert.equal(said.filter(message => message === "trying true").length, 1);
  await preview.start(DEVICES);
  preview.stop();
  assert.equal(stopped.length, 4);
});
