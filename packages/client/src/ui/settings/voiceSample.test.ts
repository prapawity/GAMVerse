import test from "node:test";
import assert from "node:assert/strict";
import { startVoiceSample, type SampleState } from "./voiceSample";
import { sessionMediaAccess } from "../media/sessionMediaAccess";

const options = { mic: "selected", speaker: "default", reduce: false };
test("closing the preview or losing access releases a late microphone without recording", async t => {
  const original = ["navigator"].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  t.after(() => {
    sessionMediaAccess.set(true);
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  let stops = 0;
  const getUserMedia = async (constraints: MediaStreamConstraints) => {
    assert.deepEqual((constraints.audio as MediaTrackConstraints).deviceId, { exact: "selected" });
    return { getTracks: () => [{ stop() { stops++; } }] };
  };
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { mediaDevices: { getUserMedia } } });
  for (const revoke of [false, true]) {
    const states: SampleState[] = [];
    const cancel = startVoiceSample(options, state => states.push(state));
    if (revoke) sessionMediaAccess.set(false);
    else cancel();
    await Promise.resolve();
    cancel();
    assert.deepEqual(states, ["opening", "idle"]);
  }
  assert.equal(stops, 2);
});
