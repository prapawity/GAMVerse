import assert from "node:assert/strict";
import test from "node:test";
import { EMPTY_STATE } from "../frame/look/emptyState";
import { officeFrameState, runsOffice, whyNoVoice, type OfficeSource } from "./officeFrameState";
import { member, OPEN, person, source, zone } from "./testOffice";

const state = (part: Partial<OfficeSource> = {}, before = EMPTY_STATE) => officeFrameState(source(part), OPEN, before);
const meeting = { kind: "meeting" as const, members: [member("me"), member("ann")] }, lost = { status: "reconnecting" as const, problem: null, nextTryAtMs: null };

test("only those who run the office may invite, furnish and run it", () => {
  assert.deepEqual((["owner", "admin", "maintainer", "user"] as const).map(runsOffice), [true, true, true, false]);
  const may = (role: OfficeSource["office"]["role"]) => state({ office: { name: "", role } }).may;
  assert.deepEqual([may("user").invite, may("user").speakToAll, may("maintainer").furnish, may("maintainer").speakToAll, may("admin").hostTalk], [false, false, true, false, true]);
});

test("without a line nobody knows how many are here, and what was on is lost, not on", () => {
  const now = state({ line: lost, voice: { ...source().voice, mic: true } });
  assert.deepEqual([now.office.here, now.mic.state, now.audience.hear], [null, "lost", 0]);
});

test("a short loss of the office line does not say that nobody hears me while the voice goes on", () => {
  const before = { ...state({ conversation: meeting }), audience: { hear: 1, see: 1, toAll: false } };
  const now = state({ line: lost, voice: { ...source().voice, mic: true, held: true } }, before);
  assert.deepEqual([now.mic.state, now.audience.hear, now.talk?.people.length], ["on", 1, 1]);
});

test("my camera to the whole office is said, also outside a talk", () => assert.deepEqual([state({ speaking: { now: [], asked: [], me: false, picture: true } }).audience.allSee, state().audience.allSee], [true, false]));

test("alone in a room its tools stay in reach, but it is no talk", () => {
  const alone = { conversation: { ...meeting, members: [member("me")] }, myZone: zone("one", { name: "Room 1" }), mayLock: true, locked: false };
  assert.equal(state(alone).talk, null);
  assert.deepEqual(state(alone).myRoom, { name: "Room 1", meeting: true, locked: false });
  assert.equal(state({ ...alone, voice: { ...source().voice, camera: true } }).talk?.people.length, 0);
  assert.equal(state({ ...alone, mayLock: false }).myRoom?.locked, null);
});

test("sharing is left out where the browser cannot do it", () => assert.equal(state({ voice: { ...source().voice, mayShare: false } }).share, null));

test("the loudness of my mic is kept, because it comes on its own way", () => assert.equal(state({}, { ...EMPTY_STATE, settings: { ...EMPTY_STATE.settings, level: 0.4 } }).settings.level, 0.4));

test("until the first picture of the office is there the list of people is not empty but unknown", () => {
  assert.equal(state({ here: [], line: lost }).people.state, "offline");
  assert.equal(state({ here: [["s-ann", person("ann")]] }).people.state, "ready");
});

test("why the mic does nothing: the first reason that counts", () => {
  const all = { others: true, statusAllows: true, joined: true, connected: true };
  assert.equal(whyNoVoice(all), null);
  assert.deepEqual([whyNoVoice({ ...all, statusAllows: false, others: false }), whyNoVoice({ ...all, others: false }), whyNoVoice({ ...all, joined: false }), whyNoVoice({ ...all, connected: false })], [["talk.needsFree"], ["talk.needed"], ["talk.outside"], ["talk.connecting"]]);
});
