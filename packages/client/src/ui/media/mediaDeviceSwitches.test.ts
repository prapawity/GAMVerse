import assert from "node:assert/strict";
import test from "node:test";
import type { LocalVideoTrack } from "livekit-client";
import { createMediaDeviceSwitches } from "./mediaDeviceSwitches.js";

type Bindings = Parameters<typeof createMediaDeviceSwitches>[0];
type Services = NonNullable<Parameters<typeof createMediaDeviceSwitches>[1]>;
type DeviceRoom = NonNullable<ReturnType<Bindings["rooms"]>[number]>;
const pending = <T>() => { let resolve!: (value: T) => void, reject!: (cause: unknown) => void; const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
const track = (id: string, kind = "video") => ({ id, kind }) as unknown as LocalVideoTrack;
const kinds = { Track: { Source: { Camera: "camera" }, Kind: { Video: "video" } } } as Awaited<ReturnType<Services["livekit"]>>;
function setup() {
  const events: { action: string; args: unknown[] }[] = [];
  const audio = { current: { inputDeviceId: "old-mic", outputDeviceId: "old-speaker" } }, background: Bindings["background"] = { current: "blur" };
  let rooms: (DeviceRoom | null)[] = [];
  const event = (action: string, ...args: unknown[]) => { events.push({ action, args }); };
  const services: Services = {
    saveAudioInputDevice: id => event("save-mic", id), saveAudioOutputDevice: id => event("save-speaker", id),
    readMediaDevicePreferences: () => ({ audioinput: "saved-mic", audiooutput: "saved-speaker", videoinput: "saved-camera" }),
    persistMediaDevicePreferences: (...args) => event("save-camera", ...args),
    applyCameraBackgroundMode: async (camera, mode) => { event("effect", camera, mode); }, saveCameraBackgroundMode: mode => event("save-background", mode),
    livekit: async () => kinds,
  };
  const bindings: Bindings = { rooms: () => rooms, audioPreferences: audio, background,
    setAudioDevicePreferences: value => event("show-audio", value), setCameraDeviceId: value => event("show-camera", value), setCameraBackgroundMode: value => event("show-background", value),
    speaker: async id => { event("speaker", id); } };
  const makeRoom = (id: string, switchDevice: (kind: string, device: string, exact?: boolean) => Promise<boolean> = async () => true, camera = track(id)) => ({
    switchActiveDevice: (kind: string, device: string, exact?: boolean) => { event("switch", id, kind, device, exact); return switchDevice(kind, device, exact); },
    localParticipant: { getTrackPublication: (source: unknown) => { event("camera-track", id, source); return { track: camera }; } },
  }) as unknown as DeviceRoom;
  return { controls: () => createMediaDeviceSwitches(bindings, services), bindings, services, makeRoom, events, audio, background, rooms: (next: (DeviceRoom | null)[]) => { rooms = next; } };
}
test("microphone changes are optimistic and switch every captured room, using the browser default id", async () => {
  const work = setup(), first = pending<boolean>(), second = pending<boolean>(), previous = work.audio.current;
  work.rooms([work.makeRoom("one", () => first.promise), null, work.makeRoom("two", () => second.promise)]);
  const changing = work.controls().switchMicrophoneDevice("");
  assert.notEqual(work.audio.current, previous); assert.equal(work.audio.current.inputDeviceId, "");
  assert.deepEqual(work.events.map(event => event.action), ["show-audio", "save-mic", "switch", "switch"]);
  assert.ok(work.events.filter(event => event.action === "switch").every(event => event.args[2] === "default"));
  first.resolve(true); second.resolve(true); await changing;
  assert.equal(work.audio.current.outputDeviceId, "old-speaker");
});
test("microphone failure rolls back the captured rooms and preference even if current rooms changed", async () => {
  const work = setup(), result = pending<boolean>(), previous = work.audio.current, error = new Error("mic failed");
  work.rooms([work.makeRoom("old-room", (_kind, device) => device === "new-mic" ? result.promise : Promise.reject(new Error("rollback failed")))]);
  const changing = work.controls().switchMicrophoneDevice("new-mic");
  work.rooms([work.makeRoom("new-room")]); result.reject(error);
  await assert.rejects(changing, cause => cause === error);
  assert.equal(work.audio.current, previous);
  assert.deepEqual(work.events.filter(event => event.action === "switch").map(event => event.args.slice(0, 3)), [["old-room", "audioinput", "new-mic"], ["old-room", "audioinput", "old-mic"]]);
  assert.equal(work.events.at(-1)?.action, "save-mic"); assert.equal(work.events.at(-1)?.args[0], "old-mic");
});
test("speaker failure restores the original whole preference object after its optimistic update", async () => {
  const work = setup(), output = pending<void>(), previous = work.audio.current, error = new Error("speaker failed");
  work.bindings.speaker = () => output.promise;
  const changing = work.controls().switchSpeakerDevice("new-speaker");
  assert.equal(work.audio.current.outputDeviceId, "new-speaker"); output.reject(error);
  await assert.rejects(changing, cause => cause === error);
  assert.equal(work.audio.current, previous);
  assert.deepEqual(work.events.filter(event => event.action === "save-speaker").map(event => event.args[0]), ["new-speaker", "old-speaker"]);
});
test("camera commits only after every captured room succeeds and calls its persistence collaborator once", async () => {
  const work = setup(), one = pending<boolean>(), two = pending<boolean>();
  work.rooms([work.makeRoom("one", () => one.promise), work.makeRoom("two", () => two.promise)]);
  const changing = work.controls().switchCameraDevice("");
  assert.equal(work.events.some(event => event.action === "show-camera" || event.action === "save-camera"), false);
  one.resolve(true); two.resolve(true); await changing;
  assert.deepEqual(work.events.filter(event => event.action === "switch").map(event => event.args.slice(1)), [["videoinput", "default", false], ["videoinput", "default", false]]);
  assert.deepEqual(work.events.find(event => event.action === "save-camera")?.args, [{ audioinput: "saved-mic", audiooutput: "saved-speaker", videoinput: "default" }]);
  assert.deepEqual(work.events.slice(-2).map(event => event.action), ["save-camera", "show-camera"]);
});
test("failed camera switching rolls back exact saved devices without committing camera state", async () => {
  const work = setup(), error = new Error("camera failed");
  work.rooms([work.makeRoom("one", async (_kind, device) => { if (device === "new-camera") throw error; return true; })]);
  await assert.rejects(work.controls().switchCameraDevice("new-camera"), cause => cause === error);
  assert.deepEqual(work.events.filter(event => event.action === "switch").map(event => event.args.slice(1)), [["videoinput", "new-camera", true], ["videoinput", "saved-camera", true]]);
  assert.equal(work.events.some(event => event.action === "show-camera" || event.action === "save-camera"), false);
});
test("camera operations retain their own completion order when an earlier request finishes later", async () => {
  const work = setup(), first = pending<boolean>(), second = pending<boolean>();
  work.rooms([work.makeRoom("one", (_kind, device) => device === "first" ? first.promise : second.promise)]);
  const controls = work.controls(), before = controls.switchCameraDevice("first"), after = controls.switchCameraDevice("second");
  second.resolve(true); await after; first.resolve(true); await before;
  assert.deepEqual(work.events.filter(event => event.action === "show-camera").map(event => event.args[0]), ["second", "first"]);
});
test("background reads rooms after loading Track and commits only after all video processors finish", async () => {
  const work = setup(), importing = pending<Awaited<ReturnType<Services["livekit"]>>>(), effect = pending<void>(), selected = track("new");
  work.services.livekit = () => importing.promise;
  work.services.applyCameraBackgroundMode = (camera, mode) => { work.events.push({ action: "effect", args: [camera, mode] }); return effect.promise; };
  work.rooms([work.makeRoom("old")]); const changing = work.controls().changeCameraBackgroundMode("image");
  work.rooms([work.makeRoom("new", undefined, selected), work.makeRoom("audio", undefined, track("audio", "audio"))]);
  importing.resolve(kinds); await Promise.resolve();
  assert.deepEqual(work.events.filter(event => event.action === "effect").map(event => event.args), [[selected, "image"]]);
  assert.equal(work.background.current, "blur"); effect.resolve(); await changing;
  assert.equal(work.background.current, "image"); assert.deepEqual(work.events.slice(-2).map(event => event.action), ["save-background", "show-background"]);
});
test("background failure rolls back captured video tracks to the mode from before its import", async () => {
  const work = setup(), importing = pending<Awaited<ReturnType<Services["livekit"]>>>(), effect = pending<void>(), camera = track("captured"), error = new Error("effect failed");
  work.services.livekit = () => importing.promise;
  work.services.applyCameraBackgroundMode = async (value, mode) => { work.events.push({ action: "effect", args: [value, mode] }); if (mode === "image") return effect.promise; throw new Error("rollback failed"); };
  const changing = work.controls().changeCameraBackgroundMode("image"); work.background.current = "off";
  work.rooms([work.makeRoom("current", undefined, camera)]); importing.resolve(kinds); await Promise.resolve();
  work.rooms([work.makeRoom("later")]); effect.reject(error); await assert.rejects(changing, cause => cause === error);
  assert.deepEqual(work.events.filter(event => event.action === "effect").map(event => event.args), [[camera, "image"], [camera, "blur"]]);
  assert.equal(work.background.current, "off"); assert.equal(work.events.some(event => event.action === "save-background"), false);
});

// Parity with main for this extraction: a resolved false is currently distinct from a rejected device switch.
test("microphone false-result and thrown-error paths retain their existing commit versus rollback behavior", async () => {
  for (const rejects of [false, true]) {
    const work = setup(), previous = work.audio.current, error = new Error("mic rejected");
    work.rooms([work.makeRoom("one", async (_kind, device) => {
      if (device !== "new-mic") return true;
      if (rejects) throw error;
      return false;
    })]);
    const changing = work.controls().switchMicrophoneDevice("new-mic");
    if (rejects) await assert.rejects(changing, cause => cause === error); else await changing;
    assert.equal(work.audio.current.inputDeviceId, rejects ? "old-mic" : "new-mic");
    if (rejects) assert.equal(work.audio.current, previous);
    assert.deepEqual(work.events.filter(event => event.action === "save-mic").map(event => event.args[0]), rejects ? ["new-mic", "old-mic"] : ["new-mic"]);
  }
});

// Parity only; this refactor does not change the camera API's false-result handling.
test("camera false-result and thrown-error paths retain their existing commit versus rollback behavior", async () => {
  for (const rejects of [false, true]) {
    const work = setup(), error = new Error("camera rejected");
    work.rooms([work.makeRoom("one", async (_kind, device) => {
      if (device !== "new-camera") return true;
      if (rejects) throw error;
      return false;
    })]);
    const changing = work.controls().switchCameraDevice("new-camera");
    if (rejects) await assert.rejects(changing, cause => cause === error); else await changing;
    assert.deepEqual(work.events.filter(event => event.action === "show-camera").map(event => event.args[0]), rejects ? [] : ["new-camera"]);
    assert.equal(work.events.filter(event => event.action === "save-camera").length, rejects ? 0 : 1);
    assert.deepEqual(work.events.filter(event => event.action === "switch").map(event => event.args[2]), rejects ? ["new-camera", "saved-camera"] : ["new-camera"]);
  }
});
