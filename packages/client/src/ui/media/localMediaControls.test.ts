import assert from "node:assert/strict";
import test from "node:test";
import { setCamera, setScreenShare } from "./localMediaControls";
import { mediaControlError } from "./mediaControlError";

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

test("every media failure has a readable message", () => {
  for (const name of ["OverconstrainedError", "NotFoundError", "NotReadableError", "NotAllowedError", "AbortError"])
    for (const source of ["microphone", "camera", "screen_share", undefined] as const) {
      const error = mediaControlError(new DOMException("", name), source);
      assert.ok(error.message.length > 20, `${name} ${source}: "${error.message}"`);
    }
  const own = new Error("Device disconnected");
  assert.equal(mediaControlError(own, "camera"), own);
});
