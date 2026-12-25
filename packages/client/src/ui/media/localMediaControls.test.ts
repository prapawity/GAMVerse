import assert from "node:assert/strict";
import test from "node:test";
import { setCamera, setScreenShare } from "./localMediaControls";

function room(missing: string[] = []) {
  const captures: any[] = []; const stopped: string[] = [];
  const publication = (source: string) => [source, { source, track: { stop: () => stopped.push(source) } }] as const;
  const localParticipant: any = {
    videoTrackPublications: new Map([publication("camera"), publication("screen_share")]), audioTrackPublications: new Map([publication("microphone"), publication("screen_share_audio")]),
    setCameraEnabled: async (_enabled: boolean, options?: any) => { captures.push(options?.deviceId); const error = missing[captures.length - 1]; if (error) throw new DOMException("", error); },
    setScreenShareEnabled: async () => undefined,
  };
  return { room: { localParticipant }, captures, stopped };
}

test("a saved camera that is not plugged in falls back to the default one and says so", async () => {
  const { room: fake, captures } = room(["OverconstrainedError"]);
  assert.equal(await setCamera(fake, true, "off"), "Your saved camera is not connected. The default camera is used instead.");
  assert.deepEqual(captures, [undefined, { ideal: "default" }]);
});

test("other camera failures are not retried and keep their cause", async () => {
  const { room: fake, captures } = room(["NotAllowedError"]);
  await assert.rejects(setCamera(fake, true, "off"), { name: "NotAllowedError" });
  assert.equal(captures.length, 1);
});

test("a background effect that fails leaves the camera on", async () => {
  const notice = await setCamera(room().room, true, "blur", async () => { throw new Error("Background effects are not supported by this browser."); });
  assert.match(notice ?? "", /not supported/);
});

test("ending a screen share ends its picture and its sound, and leaves microphone and camera alone", async () => {
  const { room: fake, stopped } = room();
  await setScreenShare(fake, false);
  assert.deepEqual(stopped, ["screen_share", "screen_share_audio"]);
});

test("a shared tab brings its sound along, but never the sound of the office itself", async () => {
  const { room: fake } = room(); let capture: any; const unmuted: string[] = [];
  fake.localParticipant.setScreenShareEnabled = async (_enabled: boolean, options: any) => { capture = options; };
  fake.localParticipant.audioTrackPublications = new Map(["microphone", "screen_share_audio"].map(source => [source, { source, isMuted: true, unmute: async () => { unmuted.push(source); } }]));
  await setScreenShare(fake, true);
  assert.deepEqual(capture.audio, { echoCancellation: false, noiseSuppression: false, autoGainControl: false });
  assert.equal(capture.systemAudio, "exclude"); assert.equal(capture.selfBrowserSurface, "exclude");
  assert.deepEqual(unmuted, ["screen_share_audio"], "the microphone stays as it was");
});

test("a shared screen is sent as sharp text", async () => {
  const { room: fake } = room(); let capture: any, publish: any;
  fake.localParticipant.setScreenShareEnabled = async (_enabled: boolean, options: any, more: any) => { capture = options; publish = more; };
  await setScreenShare(fake, true);
  assert.equal(capture.contentHint, "detail");
  assert.equal(publish.videoCodec, "vp8");
  assert.equal(publish.degradationPreference, "maintain-resolution");
});
