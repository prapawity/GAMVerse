import assert from "node:assert/strict";
import test from "node:test";
import { audienceOf, deviceOf, lineOf, nextScreen, sharedOf, talkOf, withSpeakers, type TalkSource } from "./talk";
import { member, NOW, person } from "./testOffice";

const talk = (part: Partial<TalkSource> = {}) => talkOf({
  here: [["s-me", person("me")], ["s-ann", person("ann", { microphoneEnabled: true })]], me: "me", conversation: { kind: "meeting", members: [member("me"), member("ann")] }, mode: "join", sinceMs: NOW, place: "Room 1", meeting: null, locked: null, recording: null, busyAlone: false, loudnessOf: () => 1, pictureOf: () => null, ...part,
}, null);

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

test("in the open only those near me hear me; in a room everybody in it does", () => {
  const conversation = (kind: "meeting" | "proximity") => ({ kind, members: [member("me"), member("ann"), member("bob")] }), ask = { me: "me", mode: "join" as const, connected: true, nearby: new Set(["s-ann"]), toAll: false };
  assert.equal(audienceOf({ ...ask, conversation: conversation("proximity") }).hear, 1);
  assert.equal(audienceOf({ ...ask, conversation: conversation("meeting") }).hear, 2);
  assert.equal(audienceOf({ ...ask, conversation: conversation("meeting"), connected: false }).hear, null, "nobody knows while the voice line is not there");
  assert.equal(audienceOf({ ...ask, conversation: conversation("meeting"), mode: "listen" }).hear, 0);
});

test("a device says what really goes out", () => {
  assert.deepEqual([deviceOf(true, false), deviceOf(true, true), deviceOf(false, false, "blocked"), deviceOf(true, false, "blocked"), deviceOf(false, false, "missing")].map((one) => one.state), ["on", "lost", "blocked", "on", "off"]);
});

test("the screen of somebody else goes before mine, and the next one goes round", () => {
  const screens = [{ key: "a", username: "ann", name: "Ann" }, { key: "b", username: "bob", name: "Bob" }];
  assert.equal(sharedOf({ screens, selected: "b", mine: true, shown: true })?.by, "bob");
  assert.equal(sharedOf({ screens: [], selected: null, mine: true, shown: true })?.by, "me");
  assert.equal(sharedOf({ screens: [], selected: null, mine: false, shown: true }), null);
  assert.deepEqual([nextScreen(screens, "a"), nextScreen(screens, "b"), nextScreen(screens.slice(1), "b")], ["b", "a", null]);
});

test("a line that is tried again is lost; one that waits for me is open elsewhere", () => {
  assert.deepEqual(lineOf("reconnecting", { reason: "lost", tries: 3 }, 5), { state: "lost", tries: 3, nextTryAtMs: 5 });
  assert.deepEqual(lineOf("disconnected", { reason: "elsewhere", tries: 0 }, null), { state: "elsewhere" });
  assert.equal((lineOf("reconnecting", null, null, true) as { voiceGoesOn?: boolean }).voiceGoesOn, true);
});
