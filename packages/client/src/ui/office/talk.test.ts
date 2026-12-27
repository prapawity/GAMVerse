import assert from "node:assert/strict";
import test from "node:test";
import { audienceOf, deviceOf, lineOf, nextScreen, sharedOf, talkFocusSessions, talkOf, withSpeakers, type TalkSource } from "./talk";
import { member, NOW, person } from "./testOffice";
import { talkCount } from "../frame/talkRoster";

const talk = (part: Partial<TalkSource> = {}, before: ReturnType<typeof talkOf> = null) => talkOf({
  here: [["s-me", person("me")], ["s-ann", person("ann", { microphoneEnabled: true })]], me: "me", conversation: { kind: "meeting", members: [member("me"), member("ann")] }, mode: "join", sinceMs: NOW, nowMs: NOW, place: "Room 1", meeting: null, locked: null, recording: null, busyAlone: false, present: new Set(["i-ann", "i-bob"]), loudnessOf: () => 1, pictureOf: () => null, ...part,
}, before);

test("there is a talk only when I take part and somebody else is there", () => {
  assert.equal(talk()?.people[0].id, "ann");
  assert.equal(talk({ mode: "listen" }), null);
  assert.equal(talk({ mode: "off" }), null);
  const alone = { kind: "meeting" as const, members: [member("me")] };
  assert.equal(talk({ conversation: alone }), null);
  assert.deepEqual(talk({ conversation: alone, busyAlone: true })?.people, [], "my camera or a recording must stay in sight, so that it can be stopped");
});

test("a meeting is called after its booking, else after its room; people who meet by chance have no title", () => {
  assert.equal(talk()?.title, "Room 1");
  assert.equal(talk({ meeting: { title: "Budget", toMs: NOW + 1 } })?.title, "Budget");
  assert.equal(talk({ conversation: { kind: "proximity", members: [member("me"), member("ann")] } })?.title, undefined);
});

test("who speaks is found whatever the case of the name, and only those faces change", () => {
  const before = talk({ here: ["Ann", "bob"].map((name) => [`s-${name}`, person(name, { microphoneEnabled: true })] as const), conversation: { kind: "meeting", members: [member("me"), member("Ann"), member("bob")] } })!, now = withSpeakers(before, new Set(["ann"]))!;
  assert.deepEqual(now.people.map((one) => one.talking), [true, false]);
  assert.equal(now.people[1], before.people[1]);
  assert.equal(withSpeakers(now, new Set(["ann"])), now);
});

const ALL_THERE = new Set(["i-ann", "i-bob"]), three = (kind: "meeting" | "proximity") => ({ kind, members: [member("me"), member("ann"), member("bob")] });
const ask = { me: "me", mode: "join" as const, present: ALL_THERE, nearby: new Set(["s-ann"]) };
test("the map follows active talk partners by current session, never a lost or departed person", () => {
  const conversation = three("proximity"), here = ["me", "ann", "bob"].map(name => [`s-${name}`, person(name)] as const);
  const both = talk({ conversation, here });
  assert.deepEqual(talkFocusSessions(both, conversation), ["s-ann", "s-bob"]);
  const left = talk({ conversation, here, present: new Set(["i-ann"]) }, both);
  assert.deepEqual(talkFocusSessions(left, conversation), ["s-ann"]);
  assert.deepEqual(talkFocusSessions(talk({ conversation, here: here.slice(0, 1) }, left), conversation), []);
  assert.deepEqual(talkFocusSessions(null, conversation), []);
});
test("in the open only those near me hear me; in a room everybody in it does, and all of them see me", () => {
  assert.deepEqual(audienceOf({ ...ask, conversation: three("proximity") }), { hear: 1, see: 2 });
  assert.deepEqual(audienceOf({ ...ask, conversation: three("meeting") }), { hear: 2, see: 2 });
  assert.deepEqual(audienceOf({ ...ask, conversation: three("meeting"), present: null }), { hear: null, see: null }, "nobody knows while the voice line is not there");
  assert.deepEqual(audienceOf({ ...ask, conversation: three("meeting"), mode: "listen" }), { hear: 0, see: 0 });
});

test("somebody who left the talk or is busy still stands there, but is not counted as hearing me", () => {
  assert.deepEqual(audienceOf({ ...ask, conversation: three("meeting"), present: new Set(["i-bob"]) }), { hear: 1, see: 1 }, "ann has left the talk");
  assert.deepEqual(audienceOf({ ...ask, conversation: three("proximity"), present: new Set(["i-bob"]) }), { hear: 0, see: 1 }, "ann is busy, bob stands too far away");
  assert.deepEqual(audienceOf({ ...ask, conversation: three("meeting"), present: new Set() }), { hear: 0, see: 0 });
  const apart = (part: Partial<TalkSource>) => talk(part, talk())?.people[0].notListening;
  assert.deepEqual([apart({ present: new Set() }), apart({}), apart({ present: null })], [true, undefined, undefined]);
});

test("new voice lines have time to connect, but leaving an established talk changes the count immediately", () => {
  const empty = new Set<string>();
  const waiting = talk({ present: null });
  const joining = talk({ present: empty, nowMs: NOW + 5_000 }, waiting);
  const stillJoining = talk({ present: empty, nowMs: NOW + 7_000 }, joining);
  const connected = talk({ nowMs: NOW + 7_500 }, stillJoining);
  for (const stage of [waiting, joining, stillJoining, connected]) assert.equal(talkCount({ talk: stage }), 2);
  assert.equal(talkCount({ talk: talk({ present: empty, nowMs: NOW + 8_000 }, stillJoining) }), 1, "repeated updates cannot extend the wait");
  const left = talk({ present: empty, nowMs: NOW + 7_600 }, withSpeakers(connected, new Set(["ann"])))!;
  assert.equal(talkCount({ talk: left }), 1);
  assert.equal(left.people[0].notListening, true);
  assert.equal(left.people[0].talking, false);
  assert.equal(withSpeakers(left, new Set(["ann"]))!.people[0].talking, false);
  assert.equal(talkCount({ talk: talk({ present: null }, left) }), 1, "my reconnect cannot bring them back");
  assert.equal(talkCount({ talk: talk({}, left) }), 2);
});

test("camera and mic of the others are what they really send; a lost line says nothing else", () => {
  const seen = (part: Parameters<typeof person>[1], present: ReadonlySet<string> = ALL_THERE) => talk({ here: [["s-me", person("me")], ["s-ann", person("ann", part)]], present }, withSpeakers(talk(), new Set(["ann"])))!.people[0];
  assert.deepEqual([seen({}).camera, seen({ cameraEnabled: true }).camera], [false, true]);
  assert.deepEqual([seen({ microphoneEnabled: true }).talking, seen({ microphoneEnabled: false }).talking], [true, false], "nobody talks with the mic off");
  const away = seen({ presence: "away" }, new Set());
  assert.deepEqual([away.lineLost, away.notListening], [true, undefined]);
});

test("a device says what really goes out", () => {
  assert.deepEqual([deviceOf(true, false), deviceOf(true, true), deviceOf(false, false, "blocked"), deviceOf(true, false, "blocked"), deviceOf(false, false, "missing")].map((one) => one.state), ["on", "lost", "blocked", "on", "off"]);
});

test("the screen of somebody else goes before mine, and the next one goes round", () => {
  const screens = [{ key: "a", username: "ann", name: "Ann" }, { key: "b", username: "bob", name: "Bob" }];
  assert.equal(sharedOf({ screens, selected: "b", mine: {}, shown: true })?.by, "bob");
  assert.equal(sharedOf({ screens: [], selected: null, mine: {}, shown: true })?.by, "me");
  assert.equal(sharedOf({ screens: [], selected: null, mine: null, shown: true }), null);
  assert.deepEqual([nextScreen(screens, "a"), nextScreen(screens, "b"), nextScreen(screens.slice(1), "b")], ["b", "a", null]);
});

test("a line that is tried again is lost; one that waits for me is open elsewhere", () => {
  assert.deepEqual(lineOf("reconnecting", { reason: "lost", tries: 3 }, 5), { state: "lost", tries: 3, nextTryAtMs: 5 });
  assert.deepEqual(lineOf("disconnected", { reason: "elsewhere", tries: 0 }, null), { state: "elsewhere" });
  assert.equal((lineOf("reconnecting", null, null, true) as { voiceGoesOn?: boolean }).voiceGoesOn, true);
});
