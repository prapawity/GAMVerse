import assert from "node:assert/strict";
import test from "node:test";
import { ProximityAudience, proximityAudience } from "./proximityAudience";

const person = (name: string) => ({ sessionId: name, mediaIdentity: `${name}-media` });
const chain = ["anna", "ben", "cleo"].map(person);
const voice = { trackSid: "TR_voice", kind: "audio" }; const tabSound = { trackSid: "TR_tab", kind: "audio" }; const camera = { trackSid: "TR_camera", kind: "video" };
const share = (...tracks: object[]) => tracks as unknown as Parameters<typeof proximityAudience>[3];

test("in a chain of three the person at the far end sees but does not receive the sound, and a stranger gets nothing", () => {
  assert.deepEqual(proximityAudience(chain, new Set(["ben"]), "anna", share(voice, tabSound, camera)), [
    { participantIdentity: "ben-media", allowAll: true },
    { participantIdentity: "cleo-media", allowAll: false, allowedTrackSids: ["TR_camera"] },
  ]);
  assert.deepEqual(proximityAudience(chain, new Set(["anna", "cleo"]), "ben", share(voice)).map(entry => entry.allowAll), [true, true]);
});

test("the media server hears about changes only: who is near, who belongs, and what is shared", () => {
  const calls: unknown[][] = []; const trackPublications = new Map<string, object>([["voice", voice]]);
  let connected = () => {}; const room = { state: "connecting", on(_event: string, listener: () => void) { connected = listener; }, localParticipant: { trackPublications, setTrackSubscriptionPermissions: (...args: unknown[]) => { calls.push(args); } } } as unknown as NonNullable<Parameters<ProximityAudience["enter"]>[0]>;
  const audience = new ProximityAudience(); const update = (near: string[]) => audience.update(chain, new Set(near), "anna");
  update(["ben"]); assert.equal(calls.length, 0, "no open conversation");
  audience.enter(room, () => update(["ben"])); update(["ben"]); assert.equal(calls.length, 0, "nothing can be sent before the connection stands");
  room.state = "connected"; connected(); update(["ben"]); assert.equal(calls.length, 1); assert.equal(calls[0]![0], false);
  update(["ben", "cleo"]); assert.equal(calls.length, 2, "cleo came within earshot");
  update(["ben"]); trackPublications.set("camera", camera); update(["ben"]); assert.equal(calls.length, 4);
  audience.enter(room); update(["ben"]); assert.equal(calls.length, 5, "a new room knows nothing yet");
  audience.enter(null); update([]); assert.equal(calls.length, 5);
});
