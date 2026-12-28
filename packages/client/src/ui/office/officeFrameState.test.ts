import assert from "node:assert/strict";
import test from "node:test";
import { heardLine, seenLine } from "../frame/audience";
import { devicePress } from "../frame/devicePress";
import { EMPTY_STATE } from "../frame/look/emptyState";
import type { ShareView } from "../media/share/shareView";
import type { OnAir } from "../social/onAir";
import { largeOf, officeFrameState, runsOffice, whyNoVoice, type OfficeSource } from "./officeFrameState";
import { member, OPEN, person, source, zone } from "./testOffice";

const state = (part: Partial<OfficeSource> = {}, before = EMPTY_STATE) => officeFrameState(source(part), OPEN, before);
const meeting = { kind: "meeting" as const, members: [member("me"), member("ann")] }, lost = { status: "reconnecting" as const, problem: null, nextTryAtMs: null };

test("office management stays privileged while every office member may furnish", () => {
  assert.deepEqual((["owner", "admin", "maintainer", "user"] as const).map(runsOffice), [true, true, true, false]);
  const may = (role: OfficeSource["office"]["role"]) => state({ office: { name: "", role } }).may;
  assert.deepEqual([may("user").invite, may("user").speakToAll, may("maintainer").furnish, may("maintainer").speakToAll, may("admin").hostTalk], [false, false, true, false, true]);
  for (const role of ["owner", "admin", "maintainer", "user"] as const) assert.equal(may(role).furnish, true, role);
  assert.equal(may("user").runOffice, false);
});

test("without a line nobody knows how many are here, and what was on is lost, not on", () => {
  const now = state({ line: lost, voice: { ...source().voice, mic: true } });
  assert.deepEqual([now.office.here, now.mic.state, now.audience.hear], [null, "lost", 0]);
});

test("a mic that delivers nothing does not look on, and nobody is said to hear me", () => {
  const now = state({ conversation: meeting, voice: { ...source().voice, mic: true, micUnheard: true } });
  assert.equal(now.mic.state, "lost"); assert.equal(heardLine(now).key, "heard.nobody");
  assert.equal(devicePress("mic", now.mic.state).join(" "), "setMic false");
  assert.equal(state({ voice: { ...source().voice, micUnheard: true } }).mic.state, "off");
});

test("a short loss of the office line does not say that nobody hears me while the voice goes on", () => {
  const before = { ...state({ conversation: meeting }), audience: { hear: 1, see: 1, toAll: false } };
  const now = state({ line: lost, voice: { ...source().voice, mic: true, held: true } }, before);
  assert.deepEqual([now.mic.state, now.audience.hear, now.talk?.people.length], ["on", 1, 1]);
});

test("a mic is never green while its sound reaches nobody: the voice line is away, or not there yet", () => {
  const voice = { ...source().voice, mic: true, present: null }, now = state({ conversation: meeting, voice });
  assert.deepEqual([now.mic.state, heardLine(now).look, heardLine(now).key], ["lost", "problem", "heard.nobody"]);
  assert.equal(state({ conversation: meeting, voice: { ...voice, present: new Set(["i-ann"]) } }).mic.state, "on");
  assert.equal(state({ conversation: meeting, voice, speaking: { now: ["me"], asked: [], air: { mic: true, camera: false, share: false, cameraTrack: null, screenTrack: null } } }).mic.state, "on", "speaking to everybody has a line of its own");
  assert.equal(state({ line: lost, voice: { ...voice, held: true, unsure: true, present: new Set() } }).line.state === "lost" && (state({ line: lost, voice: { ...voice, held: true, unsure: true } }).line as { voiceGoesOn?: unknown }).voiceGoesOn, "unsure");
});

const surface = { kind: "tab", name: null } as const, SHOWN: ShareView = { state: "on", surface, unseenBy: [] }, PAUSED: ShareView = { state: "paused", why: "alone", surface };
const AIR: OnAir = { mic: false, camera: false, share: false, cameraTrack: null, screenTrack: null }, voice = source().voice;
test("mic, camera and share each show what goes out, to my talk or to everybody", () => {
  const seen = (now: ReturnType<typeof state>) => [now.mic.state, now.camera.state, now.share?.state], onAir = (part: Partial<OnAir>) => state({ speaking: { now: ["me"], asked: [], air: { ...AIR, ...part } } });
  assert.deepEqual(seen(state({ voice: { ...voice, mic: true } })), ["on", "off", "off"]);
  assert.deepEqual(seen(state({ voice: { ...voice, camera: true } })), ["off", "on", "off"]);
  assert.deepEqual(seen(state({ voice: { ...voice, screen: SHOWN } })), ["off", "off", "on"]);
  assert.deepEqual(seen(onAir({ mic: true })), ["on", "off", "off"]);
  assert.deepEqual(seen(onAir({ camera: true })), ["off", "on", "off"]);
  assert.deepEqual(seen(onAir({ share: true })), ["off", "off", "on"]);
});

test("what everybody in the office gets of me is said, also outside a talk", () => {
  const audience = (air: OnAir | null) => { const { toAll, allSee, onAir } = state({ speaking: { now: [], asked: [], air } }).audience; return [toAll, allSee, onAir]; };
  assert.deepEqual([audience(null), audience(AIR), audience({ ...AIR, mic: true }), audience({ ...AIR, camera: true }), audience({ ...AIR, share: true })], [[false, false, false], [false, false, true], [true, false, true], [false, true, true], [false, true, true]]);
});

test("that I hear nobody, that I am recorded, and where one may record", () => {
  assert.deepEqual([state({ me: { ...source({}).me, status: "do-not-disturb" } }).me.hearsNobody, state().me.hearsNobody], [true, false]);
  assert.deepEqual(state({ conversation: meeting, recording: { name: "Ann", mine: false } }).talk?.recording, { name: "Ann", mine: false });
  assert.deepEqual([state({ conversation: meeting }).may.record, state({ conversation: { ...meeting, kind: "proximity" } }).may.record, state().may.record], [true, false, false]);
});

test("a large face goes when its person leaves the talk; everybody stays as long as there is a talk", () => {
  const { talk } = state({ conversation: meeting });
  assert.deepEqual([largeOf({ person: "ann" }, talk, "me"), largeOf({ person: "me" }, talk, "me"), largeOf({ person: "bob" }, talk, "me"), largeOf({ person: null }, talk, "me"), largeOf({ person: null }, null, "me")], [{ person: "ann" }, { person: "me" }, null, { person: null }, null]);
});

test("alone in a room its tools stay in reach, but it is no talk", () => {
  const alone = { conversation: { ...meeting, members: [member("me")] }, myZone: zone("one", { name: "Room 1" }), mayLock: true, locked: false };
  assert.equal(state(alone).talk, null);
  assert.deepEqual(state(alone).myRoom, { name: "Room 1", meeting: true, locked: false });
  assert.equal(state({ ...alone, voice: { ...source().voice, camera: true } }).talk?.people.length, 0);
  assert.equal(state({ ...alone, mayLock: false }).myRoom?.locked, null);
});

test("a paused screen can be stopped, but nobody is said to see it; the camera beside it goes on", () => {
  for (const view of [PAUSED, { state: "asking", surface, people: [{ username: "eve", name: "Eve" }] }] as ShareView[]) {
    const now = state({ conversation: meeting, voice: { ...voice, screen: view } });
    assert.deepEqual([now.share?.state, devicePress("share", now.share!.state), seenLine(now).key, now.shared?.said], ["lost", ["setShare", false], "seen.nobody", ["shareLine.titlePaused"]]);
    const both = seenLine(state({ conversation: meeting, voice: { ...voice, camera: true, screen: view } })); assert.deepEqual([both.key, both.count], ["seen.by", 1]);
  }
});

test("somebody who has just come is not counted among those who see the screen", () => {
  const three = { kind: "meeting" as const, members: [member("me"), member("ann"), member("bob")] }, screen: ShareView = { ...SHOWN, unseenBy: [{ username: "bob", name: "Bob" }] };
  const seen = (camera: boolean, view: ShareView) => { const { key, count } = seenLine(state({ conversation: three, voice: { ...voice, camera, screen: view } })); return [key, count]; };
  assert.deepEqual([seen(false, SHOWN), seen(false, screen), seen(true, SHOWN), seen(true, screen)], [["seen.screen", 2], ["seen.screen", 1], ["seen.both", 2], ["seen.by", 2]]);
});

test("sharing is left out where the browser cannot do it", () => assert.equal(state({ voice: { ...source().voice, mayShare: false } }).share, null));

test("the loudness of my mic is kept, because it comes on its own way", () => assert.equal(state({}, { ...EMPTY_STATE, settings: { ...EMPTY_STATE.settings, level: 0.4 } }).settings.level, 0.4));

test("Due the first picture of the office is there the list of people is not empty but unknown", () => {
  assert.equal(state({ here: [], line: lost }).people.state, "offline");
  assert.equal(state({ here: [["s-ann", person("ann")]] }).people.state, "ready");
});

test("why the mic does nothing: the first reason that counts", () => {
  const all = { others: true, statusAllows: true, joined: true, connected: true };
  assert.equal(whyNoVoice(all), null);
  assert.deepEqual([whyNoVoice({ ...all, statusAllows: false, others: false }), whyNoVoice({ ...all, others: false }), whyNoVoice({ ...all, joined: false }), whyNoVoice({ ...all, connected: false })], [["talk.needsFree"], ["talk.needed"], ["talk.outside"], ["talk.connecting"]]);
});

test("the phone menu's walking intent reaches the room panel and ordinary entry starts booking", () => {
  const walk = officeFrameState(source(),{...OPEN,panel:"rooms",roomsStart:"walk"},EMPTY_STATE);
  assert.equal(walk.booking.initialTab,"walk");
  const normal = officeFrameState(source(),{...OPEN,panel:"rooms"},walk);
  assert.equal(normal.booking.initialTab,"book");
});

test("a projected owner still has a desk while fresh descriptors load", () => {
  assert.equal(state({ zones: [zone("mine", { kind: "private", ownerUsername: "me" })], myDeskZone: null }).me.hasDesk, true);
  assert.deepEqual(state({ line: lost }).desks, { state: "offline" });
});

test("the map signals 3D loading on the controls until the scene is painted or cancelled", () => {
  const look = source().look;
  const loading = state({ look: { ...look, view: "2d", loading3d: true } });
  assert.equal(loading.map.loading3d, true);
  for (const view of ["2d", "3d"] as const) {
    assert.equal(state({ look: { ...look, view, loading3d: false } }, loading).map.loading3d, false);
  }
});
