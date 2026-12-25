import assert from "node:assert/strict";
import test from "node:test";
import type { LocalAudioTrack } from "livekit-client";
import type { MediaDeviceEntry } from "./mediaDevices";
import { FOUND_SHOWN_MS, MICROPHONE_LOOK_MS, MicrophoneCare, NO_SOUND_SOURCE_MS } from "./microphoneCare";
import { microphoneNotice } from "./microphoneNotice";
import { readVoiceRosterActivity } from "./voiceRosterActivity";

const flush = async () => { for (let turn = 0; turn < 20; turn++) await Promise.resolve(); };
const microphone = (deviceId: string, groupId = `g-${deviceId}`) => ({ kind: "audioinput" as const, deviceId, groupId, label: `Microphone ${deviceId}` });
const LEASE = { known: true, admitted: true, newLease: true }, SAME = { ...LEASE, newLease: false }, ALONE = { known: true, admitted: false, newLease: false };

/** A computer with microphones, and the one the person talks into. */
function computer({ saved = "default", devices = [microphone("default", "g-builtin"), microphone("builtin")] as MediaDeviceEntry[] } = {}) {
  let nowMs = 0, permission: PermissionState | null = "granted", peak: number | null = 0.1, changed = () => {}, permitted = () => {};
  const timers = new Set<{ run: () => void; ms: number; dueMs: number }>(), switched: string[] = [], said: string[] = [];
  let deliveries = 0;
  const source = { muted: false, readyState: "live", used: { deviceId: "default", groupId: "g-builtin" }, getSettings() { return this.used; } };
  const track = { mediaStream: { getAudioTracks: () => [source] }, mediaStreamTrack: {} } as unknown as LocalAudioTrack;
  const care = new MicrophoneCare({
    listDevices: async () => devices, onDevicesChanged: listener => { changed = listener; return () => { changed = () => {}; }; },
    permission: async () => permission, onPermissionChanged: listener => { permitted = listener; return () => {}; },
    openLevel: () => ({ peak: () => peak, close() {} }), savedMicrophone: () => saved, now: () => nowMs,
    every: (run, ms) => { const timer = { run, ms, dueMs: nowMs + ms }; timers.add(timer); return () => { timers.delete(timer); }; },
  });
  care.onDeliveryChanged = () => { deliveries++; };
  let emptied = 0; care.onNothingSent = () => { emptied++; care.sessionChanged({ muted: true, connected: true }); };
  care.onSaid = saying => { said.push(saying); };
  const stop = care.start();
  care.roomChanged({ switchActiveDevice: async (_kind, id, exact = true) => { switched.push(exact ? id : `any, first ${id}`); source.used = { deviceId: id, groupId: `g-${id}` }; return true; } });
  return {
    care, source, track, emptied: () => emptied, switched, said, stop, deliveries: () => deliveries, timers: () => timers.size,
    on() { care.sessionChanged({ muted: false, connected: true }); care.trackChanged(track); },
    off() { care.sessionChanged({ muted: true, connected: true }); },
    sound(level: number | null) { peak = level; },
    /** The browser knows these from now on, without any event. */
    name(...now: MediaDeviceEntry[]) { devices = now; },
    async plug(...now: MediaDeviceEntry[]) { devices = now; changed(); await flush(); },
    async allow(state: PermissionState | null) { permission = state; permitted(); await flush(); },
    pass(ms: number) { for (const endMs = nowMs + ms; nowMs < endMs;) { nowMs += MICROPHONE_LOOK_MS; for (const timer of [...timers]) if (timer.dueMs <= nowMs) { timer.dueMs = nowMs + timer.ms; timer.run(); } } },
    acts: () => microphoneNotice(care.facts())?.acts.map(({ act }) => act) ?? [],
    says: () => microphoneNotice(care.facts())?.text ?? null,
  };
}

test("a microphone that is on and delivers only zeros is reported within six seconds, also when it falls silent later", async () => {
  const c = computer(); await flush(); c.on(); c.pass(60_000);
  assert.equal(c.says(), null);
  c.sound(0); c.pass(4_500); assert.equal(c.says(), null);
  c.pass(1_500); assert.equal(c.says(), "sound.silent");
  c.sound(0.1); c.pass(250); assert.equal(c.says(), null);
});

test("a microphone that is off is not measured, and nothing is said about it", async () => {
  const c = computer(); await flush(); c.on(); c.sound(0); c.off(); c.pass(60_000);
  assert.equal(c.says(), null); assert.equal(c.timers(), 0);
});

test("a microphone the browser cannot measure at the moment gives no warning", async () => {
  const c = computer(); await flush(); c.on(); c.sound(null); c.pass(60_000);
  assert.equal(c.says(), null);
});

test("when the computer takes the microphone away this is said at once, the others are told, and it ends by itself", async () => {
  const c = computer(); await flush(); c.on(); c.source.muted = true; c.sound(0); c.pass(MICROPHONE_LOOK_MS);
  assert.equal(c.says(), "sound.interrupted"); assert.equal(c.deliveries(), 1);
  c.pass(20_000); assert.equal(c.says(), "sound.interrupted", "not called silent as well");
  c.source.muted = false; c.sound(0.1); c.pass(MICROPHONE_LOOK_MS);
  assert.equal(c.says(), null); assert.equal(c.deliveries(), 2);
});

test("what the others are shown follows the real sound, not only the switch", () => {
  const shown = (publication: object) => readVoiceRosterActivity({ identity: "me", trackPublications: new Map([["m", { source: "microphone", isMuted: false, ...publication }]]) }).microphone;
  assert.equal(shown({}), true);
  assert.equal(shown({ isUpstreamPaused: true }), false);
  assert.equal(shown({ track: { source: "microphone", mediaStream: { getTracks: () => [{ muted: true }] } } }), false);
  assert.equal(shown({ track: { source: "microphone", mediaStream: { getTracks: () => [{ muted: false }] } } }), true);
});

test("a microphone that ended names the browser when the permission is gone, and the device otherwise", async () => {
  for (const [state, text] of [["denied", "sound.blocked"], ["prompt", "sound.blocked"], ["granted", "sound.gone"], [null, "sound.gone"]] as const) {
    const c = computer(); await flush(); c.on(); await c.allow(state); c.off(); await c.care.deviceStopped();
    assert.equal(c.says(), text, String(state));
    c.on(); assert.equal(c.says(), null, "solved");
  }
});

test("a permission that is given again takes the sentence away and leaves the microphone off", async () => {
  const c = computer(); await flush(); c.on(); await c.allow("denied"); c.off(); await c.care.deviceStopped();
  await c.allow("granted");
  assert.equal(c.says(), null); assert.equal(c.care.facts().on, false);
});

test("a new microphone is offered, never taken by itself, and the offer ends", async () => {
  const c = computer(); await flush(); c.on();
  await c.plug(microphone("default", "g-builtin"), microphone("builtin"), microphone("usb"));
  assert.deepEqual(c.care.facts().found, { id: "usb", name: "Microphone usb" }); assert.equal(c.says(), "sound.found"); assert.deepEqual(c.switched, []);
  c.pass(FOUND_SHOWN_MS); assert.equal(c.says(), null);
});

test("no offer for a microphone the browser uses already, and none any more when it is pulled out", async () => {
  const c = computer(); await flush(); c.on(); c.source.used = { deviceId: "default", groupId: "g-usb" };
  await c.plug(microphone("default", "g-usb"), microphone("builtin"), microphone("usb"));
  assert.equal(c.says(), null);
  await c.plug(microphone("builtin"), microphone("usb"), microphone("third")); assert.equal(c.says(), "sound.found");
  await c.plug(microphone("builtin"), microphone("usb")); assert.equal(c.says(), null);
});

test("the only microphone comes back: it stays off, and the button that turns it on says so", async () => {
  const c = computer(); await flush(); c.care.arrived(SAME, true); c.on(); c.off(); await c.care.deviceStopped(); await c.plug();
  assert.equal(c.says(), "sound.gone");
  await c.plug(microphone("default", "g-usb"), microphone("usb"));
  assert.equal(c.says(), "sound.foundOff"); assert.equal(c.care.facts().on, false);
  assert.deepEqual(microphoneNotice(c.care.facts())!.acts.map(({ act }) => act), ["turnOnWith", "keepOther"]);
});

test("the saved headset is used again when it is back; while the microphone is off nothing is said and it stays off", async () => {
  const c = computer({ saved: "headset" }); await flush(); c.on();
  await c.plug(microphone("default", "g-builtin"), microphone("builtin"), microphone("headset"));
  assert.deepEqual(c.switched, ["headset"]); assert.deepEqual(c.said, ["back"]); assert.equal(c.says(), null);
  const off = computer({ saved: "headset" }); await flush();
  await off.plug(microphone("default", "g-builtin"), microphone("builtin"), microphone("headset"));
  assert.deepEqual(off.switched, ["headset"]); assert.deepEqual(off.said, []); assert.equal(off.care.facts().on, false);
});

test("a saved headset that is pulled out while the microphone is off does not stop the next press from using another one", async () => {
  const all = [microphone("default", "g-builtin"), microphone("builtin"), microphone("headset")], c = computer({ saved: "headset", devices: all }); await flush();
  c.on(); c.off(); await c.plug(...all.slice(0, 2));
  assert.deepEqual(c.switched, ["any, first default"]); assert.equal(c.care.facts().on, false);
  await c.plug(...all); assert.deepEqual(c.switched, ["any, first default", "headset"]);
  const on = computer({ saved: "headset", devices: all }); await flush(); on.on(); await on.plug(...all.slice(0, 2));
  assert.deepEqual(on.switched, [], "a microphone that is on is replaced by the voice session");
});

test("before the person allows the microphone the browser names none, so the first names are no news", async () => {
  const c = computer({ devices: [microphone("", "")] }); await flush();
  await c.plug(microphone("default", "g-builtin"), microphone("builtin"));
  assert.equal(c.says(), null);
});

test("another group while the microphone was on gives exactly one notice, at every new group until the person decides", async () => {
  const c = computer(); await flush(); let notices = 0, before: string | null = null;
  c.care.subscribe(() => { const now = c.says(); if (now === "sound.offInNewGroup" && before !== now) notices++; before = now; });
  c.on(); c.care.arrived(SAME, true); assert.equal(c.says(), null);
  c.off(); c.care.arrived(ALONE, false); assert.equal(c.says(), null, "nobody is there yet");
  c.care.arrived(LEASE, true); c.care.arrived(SAME, true); assert.equal(c.says(), "sound.offInNewGroup"); assert.equal(notices, 1);
  c.care.arrived(ALONE, false); c.care.arrived(LEASE, true); assert.equal(notices, 2);
  c.care.pressedOff(); assert.equal(c.says(), null);
  c.care.arrived(LEASE, true); assert.equal(c.says(), null, "the person wants it off");
});

test("the same people after a loss are no new group, also while the microphone is still opening", async () => {
  const c = computer(); await flush(); c.on(); c.care.arrived(SAME, true); c.off(); c.care.arrived(ALONE, false); c.care.arrived(SAME, true); assert.equal(c.says(), "sound.offInNewGroup");
  c.care.sameAgain(); assert.equal(c.says(), null); c.care.arrived(SAME, true); assert.equal(c.says(), null);
});

test("walking on to the next group, without any admission lease, says that the microphone is off", async () => {
  const c = computer(); await flush(); c.on(); c.care.arrived(SAME, true); assert.equal(c.says(), null);
  for (let group = 0; group < 3; group++) {
    c.off(); c.care.arrived(ALONE, false); assert.equal(c.says(), null, "nobody is there yet");
    c.care.arrived(SAME, false); c.care.arrived(SAME, true); assert.equal(c.says(), "sound.offInNewGroup", "the place for the voice can come a moment later");
  }
  c.on(); assert.equal(c.says(), null); c.off(); c.care.arrived(SAME, true); assert.equal(c.says(), null, "a colleague who switches it off is no new group");
});

test("no notice for somebody who never talked, who only listens, or whose microphone stayed on", async () => {
  const c = computer(); await flush(); c.care.arrived(LEASE, true); assert.equal(c.says(), null);
  c.on(); c.care.arrived(LEASE, true); assert.equal(c.says(), null);
  c.off(); c.care.arrived(LEASE, false); assert.equal(c.says(), null);
});

test("a microphone that is shown as on without a device behind it is switched off within seconds, and that is said", async () => {
  for (const [gone, text] of [["no track", "sound.gone"], ["ended", "sound.gone"], ["forbidden", "sound.blocked"]] as const) {
    const c = computer(); await flush(); c.on(); c.pass(60_000); assert.equal(c.emptied(), 0);
    if (gone === "forbidden") await c.allow("denied");
    if (gone === "ended") c.source.readyState = "ended"; else c.care.trackChanged(null);
    c.pass(NO_SOUND_SOURCE_MS - MICROPHONE_LOOK_MS); assert.equal(c.care.facts().on, true, "LiveKit may still find another device");
    c.pass(MICROPHONE_LOOK_MS * 2); await flush();
    assert.deepEqual([c.emptied(), c.care.facts().on, c.says(), c.timers()], [1, false, text, 0], gone);
  }
});

test("a device that is there again in time is no reason to switch the microphone off", async () => {
  const c = computer(); await flush(); c.on();
  for (let time = 0; time < 5; time++) { c.care.trackChanged(null); c.pass(NO_SOUND_SOURCE_MS / 2); c.care.trackChanged(c.track); c.pass(1_000); }
  assert.equal(c.emptied(), 0); assert.equal(c.care.facts().on, true);
});

test("the first headset is offered although the browser gave no names before the microphone was on", async () => {
  const c = computer({ devices: [microphone("", "")] }); await flush();
  const builtin = [microphone("default", "g-builtin"), microphone("builtin")];
  c.name(...builtin); c.on(); await flush(); assert.equal(c.says(), null, "the first names are no news");
  await c.plug(...builtin, microphone("headset")); assert.equal(c.says(), "sound.found");
  const allowed = computer({ devices: [microphone("", "")] }); await flush(); allowed.name(...builtin); await allowed.allow("granted");
  await allowed.plug(...builtin, microphone("headset")); assert.equal(allowed.says(), "sound.found", "also when only the permission was given");
});

test("names that the browser hides again are no unplugged microphones", async () => {
  const all = [microphone("default", "g-builtin"), microphone("builtin"), microphone("headset")], c = computer({ saved: "headset", devices: all }); await flush();
  c.on(); c.off(); await c.plug(microphone("", "")); await c.plug(...all);
  assert.deepEqual(c.switched, []); assert.equal(c.says(), null);
});

test("every notice about a microphone that is off can be put away, and turning it on is offered only where that works", async () => {
  for (const [permission, text] of [["denied", "sound.blocked"], ["granted", "sound.gone"]] as const) {
    const c = computer(); await flush(); c.care.arrived(SAME, true); c.on(); await c.allow(permission); c.off(); await c.care.deviceStopped();
    assert.equal(c.says(), text); assert.ok(c.acts().includes("turnOn"));
    c.care.arrived(ALONE, false); c.care.sessionChanged({ muted: true, connected: false });
    assert.equal(c.says(), text); assert.equal(c.acts().includes("turnOn"), false, "alone the press would do nothing"); assert.ok(c.acts().includes("leaveOff"));
    c.care.pressedOff(); assert.equal(c.says(), null);
    c.care.sessionChanged({ muted: true, connected: true }); c.care.arrived(SAME, true); assert.equal(c.says(), null, "the person wants it off");
  }
  const c = computer(); await flush(); c.on(); c.off(); await c.care.deviceStopped(); await c.plug(); await c.plug(microphone("usb"));
  assert.deepEqual([c.says(), c.acts()], ["sound.foundOff", ["use", "keepOther"]]);
});

test("the notice of a new conversation waits until its button works", async () => {
  const c = computer(); await flush(); c.on(); c.care.sessionChanged({ muted: true, connected: false }); c.care.arrived(ALONE, false); c.care.arrived(SAME, true);
  assert.equal(c.says(), null); c.off(); assert.equal(c.says(), "sound.offInNewGroup");
});

test("the mic of a talk is told only while it is on: with its track, or without one while the device changes", async () => {
  const c = computer(); await flush(); assert.equal(c.care.inUse(), null);
  c.on(); assert.equal(c.care.inUse()?.track, c.source);
  c.source.readyState = "ended"; assert.deepEqual(c.care.inUse(), { track: null });
  c.off(); assert.equal(c.care.inUse(), null);
});

test("while the voice line is being repaired the mic still belongs to the talk, so a trial opens no second one", async () => {
  const c = computer(), target = { kind: "meeting", id: "room", officeId: "office", sessionKey: "entry" } as const; await flush(); c.on(); c.care.sessionChanged({ muted: false, connected: false, target }); c.care.trackChanged(null);
  assert.deepEqual([c.care.facts().on, c.care.facts().held, c.care.inUse()], [false, true, { track: null }]);
  c.care.sessionChanged({ muted: false, connected: false, target: null }); assert.equal(c.care.inUse(), null, "the talk is over");
});
