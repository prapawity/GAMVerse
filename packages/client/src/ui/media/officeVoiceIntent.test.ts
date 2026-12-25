import assert from "node:assert/strict";
import test from "node:test";
import type { ConversationSnapshot } from "@gammyverse/shared";
import { LEFT_ALONE_RETURN_MS, PLACE_AGAIN_LIMIT_MS, SAME_PEOPLE_RETURN_MS } from "./conversationReturn";
import { OfficeVoiceIntent, RETURN_CHECK_INTERVAL_MS, type VoiceFacts } from "./officeVoiceIntent";
import { onlineUsernames } from "./onlineUsernames";
import type { VoiceTarget } from "./voiceTarget";

type Kind = "proximity" | "meeting";
/** What the server says: who is in my conversation. */
const talk = (people: string[], { id = "talk-1", kind = "proximity" as Kind, room = "place", incarnation = "run-1", lease = undefined as string | undefined } = {}): ConversationSnapshot =>
  ({ officeId: "office", roomIncarnationId: incarnation, ...(lease ? { admissionLeaseId: lease } : {}), conversation: { id, kind, generation: 1, mediaTarget: { id: room }, members: people.map(username => ({ username, sessionId: `${username}-${incarnation}`, mediaIdentity: username })) } }) as unknown as ConversationSnapshot;
const alone = (incarnation = "run-1"): ConversationSnapshot => ({ officeId: "office", roomIncarnationId: incarnation, conversation: null }) as unknown as ConversationSnapshot;

function office(microphone = true) {
  let nowMs = 0, held = false, mic = microphone, targetKind: string | undefined, released = 0; const timers: (() => void)[] = [], shown: (string | null)[] = [], did: string[] = [];
  const session = {
    get microphoneWanted() { return mic; }, isProximityTarget: () => targetKind === "proximity", recover: () => {},
    suppressMedia: () => { mic = false; did.push("off"); }, setMuted: async (muted: boolean) => { mic = !muted; }, restoreMicrophone: () => { mic = true; did.push("on again"); },
    setTarget: (target: VoiceTarget | null, options?: { sameConversation?: boolean }) => { targetKind = target?.kind; did.push(`${target?.conversationId ?? "nowhere"}${options?.sameConversation ? " same" : ""}`); },
  };
  const facts: VoiceFacts & { here: string[] } = { snapshot: null, target: null, mode: "join", sessionKey: "session", voiceOff: false, me: "me", here: ["me", "ann", "bob"], inOffice: () => new Set(facts.here) };
  const intent = new OfficeVoiceIntent(() => session, { get held() { return held; }, end: () => { held = false; } }, { release: () => { released++; } }, () => facts, state => shown.push(state),
    callback => { timers.push(callback); return () => { const index = timers.indexOf(callback); if (index >= 0) timers.splice(index, 1); }; }, () => nowMs);
  const says = (snapshot: ConversationSnapshot | null) => {
    facts.snapshot = snapshot; const conversation = snapshot?.conversation; facts.mode = conversation ? "join" : "off"; // As useConversationListening says it.
    facts.target = conversation ? { kind: conversation.kind, id: conversation.mediaTarget.id, officeId: "office", sessionKey: facts.sessionKey!, conversationId: conversation.id } as VoiceTarget : null;
    intent.update();
  };
  return { intent, facts, says, shown, did, session, mic: () => mic, released: () => released, held: () => held,
    lose: (withHold = true) => { held = withHold; says(null); }, holdOver: () => { held = false; intent.update(); },
    pass: (ms: number) => { for (const endMs = nowMs + ms; nowMs < endMs;) { nowMs += RETURN_CHECK_INTERVAL_MS; timers.shift()?.(); } } };
}

test("a short loss changes nothing: also not when the server first says that I am alone, before it has placed everybody", () => {
  const f = office(); f.says(talk(["me", "ann"])); f.did.length = 0;
  f.lose(); f.says(alone()); f.pass(1_000); assert.deepEqual([f.did, f.mic(), f.held()], [[], true, true]);
  f.says(talk(["me", "ann"])); assert.deepEqual([f.mic(), f.held(), f.shown.at(-1) ?? null], [true, false, null]); assert.equal(f.released(), 2);
});

test("after a restart of the office exactly the same people go on, also in a meeting with a new admission", () => {
  for (const kind of ["proximity", "meeting"] as const) {
    const f = office(); f.says(talk(["me", "ann"], { kind, lease: "first" })); f.session.setMuted(false); f.did.length = 0; f.lose(); f.facts.sessionKey = "session-2";
    f.facts.here = ["me"]; f.says(alone("run-2")); f.pass(5_000); assert.equal(f.held(), true, "ann is still on her way");
    f.facts.here = ["me", "ann"]; f.says(talk(["me", "ann"], { id: "talk-2", kind, incarnation: "run-2", lease: "second" }));
    assert.deepEqual([f.did, f.mic()], [["talk-2 same"], true]);
  }
});

test("one new person, another room or somebody who stays away makes it another conversation: the microphone stays off with a word", () => {
  for (const [name, next] of [["new person", talk(["me", "ann", "bob"], { id: "talk-2", incarnation: "run-2" })], ["another kind", talk(["me", "ann"], { id: "talk-2", kind: "meeting", incarnation: "run-2" })]] as const) {
    const f = office(); f.says(talk(["me", "ann"])); f.did.length = 0; f.lose(); f.says(next); assert.deepEqual([name, f.did, f.mic(), f.shown.at(-1)], [name, ["off", "talk-2"], false, "off"]);
    f.intent.dismiss(); assert.equal(f.shown.at(-1), null);
  }
  const room = office(); room.says(talk(["me", "ann"], { kind: "meeting" })); void room.session.setMuted(false); room.lose(); room.says(talk(["me", "ann"], { kind: "meeting", room: "elsewhere", id: "talk-2", incarnation: "run-2" })); assert.equal(room.mic(), false);
  const away = office(); away.says(talk(["me", "ann"])); away.lose(); away.says(alone("run-2")); away.pass(PLACE_AGAIN_LIMIT_MS - 500); assert.equal(away.mic(), true); away.pass(1_500); assert.deepEqual([away.mic(), away.shown.at(-1)], [false, "off"]);
});

test("when the time to talk on is over, the microphone is off and comes back only with the same people within a minute", () => {
  const f = office(); f.says(talk(["me", "ann"])); f.lose(); f.facts.here = ["me"]; f.says(alone("run-2")); f.holdOver(); assert.deepEqual([f.mic(), f.shown.at(-1)], [false, "waiting"]);
  f.pass(20_000); f.facts.here = ["me", "ann"]; f.says(talk(["me", "ann"], { id: "talk-2", incarnation: "run-2" })); assert.deepEqual([f.mic(), f.shown.at(-1), f.did.at(-1)], [true, null, "on again"]);
  const late = office(); late.says(talk(["me", "ann"])); late.lose(); late.facts.here = ["me"]; late.says(alone("run-2")); late.holdOver(); late.pass(SAME_PEOPLE_RETURN_MS + 1_000); assert.equal(late.shown.at(-1), "off");
  late.facts.here = ["me", "ann"]; late.says(talk(["me", "ann"], { id: "talk-2", incarnation: "run-2" })); assert.equal(late.mic(), false);
});

test("leaving it off wins over a microphone that is opening after the person's press", () => {
  const f = office(); f.says(talk(["me", "ann"])); f.lose(); f.facts.here = ["me"]; f.says(alone("run-2")); f.holdOver(); assert.equal(f.shown.at(-1), "waiting");
  const asked: boolean[] = []; f.session.setMuted = async muted => { asked.push(muted); }; // Turned on, and the device has not opened yet.
  void f.session.setMuted(false); f.intent.dismiss(); assert.deepEqual(asked, [false, true]);
});

test("before the microphone comes back the page is told that these are the same people", () => {
  const f = office(); f.intent.onSameAgain = () => { f.did.push("same people"); };
  f.says(talk(["me", "ann"])); f.lose(); f.facts.here = ["me"]; f.says(alone("run-2")); f.holdOver(); f.did.length = 0;
  f.facts.here = ["me", "ann"]; f.says(talk(["me", "ann"], { id: "talk-2", incarnation: "run-2" })); assert.deepEqual(f.did.slice(-2), ["same people", "on again"]);
});

test("a microphone that was off stays off, and nothing is said about it", () => {
  const f = office(false); f.says(talk(["me", "ann"])); f.lose(); f.facts.here = ["me"]; f.says(alone("run-2")); f.holdOver(); f.pass(5_000); f.facts.here = ["me", "ann"]; f.says(talk(["me", "ann"], { id: "talk-2", incarnation: "run-2" }));
  assert.equal(f.mic(), false); assert.deepEqual(f.shown, []);
});

test("the person's own press decides: nothing comes back or is said after it", () => {
  const f = office(); f.says(talk(["me", "ann", "bob"])); f.lose(); f.facts.here = ["me", "ann"]; f.says(talk(["me", "ann"], { id: "talk-2", incarnation: "run-2" })); f.holdOver(); assert.deepEqual([f.mic(), f.shown.at(-1)], [false, "waiting"]);
  void f.session.setMuted(false); f.intent.update(); assert.equal(f.shown.at(-1), null); void f.session.setMuted(true); f.intent.update();
  f.facts.here = ["me", "ann", "bob"]; f.says(talk(["me", "ann", "bob"], { id: "talk-3", incarnation: "run-2" })); assert.equal(f.mic(), false);
});

test("an outage longer than a minute closes the microphone, although nobody is back yet", () => {
  const f = office(); f.says(talk(["me", "ann"])); f.lose(); f.holdOver(); f.pass(SAME_PEOPLE_RETURN_MS - 2_000); assert.equal(f.mic(), true); f.pass(4_000); assert.deepEqual([f.mic(), f.shown.at(-1)], [false, "off"]);
});

test("a status that switches voice off wins over every return", () => {
  const f = office(); f.says(talk(["me", "ann"])); f.lose(); f.facts.voiceOff = true; f.says(talk(["me", "ann"], { id: "talk-2", incarnation: "run-2" })); assert.equal(f.mic(), false); assert.ok(!f.did.some(what => what.includes("same") || what === "on again"));
});

test("somebody whose line is lost is not in the office", () => {
  assert.deepEqual([...onlineUsernames([{ username: "ann", presence: "online" }, { username: "bob", presence: "away" }])], ["ann"]);
});

test("left alone in the open for a moment, the microphone is off and comes back with the people from before, never with a new one", () => {
  const f = office(); f.says(talk(["me", "ann", "bob"], { lease: "first" })); void f.session.setMuted(false); f.says(alone()); assert.deepEqual([f.mic(), f.shown.at(-1)], [false, "alone"]);
  f.pass(15_000); f.says(talk(["me", "ann"], { id: "talk-2", lease: "second" })); assert.deepEqual([f.mic(), f.shown.at(-1), f.did.at(-1)], [true, null, "on again"]);
  const stranger = office(); stranger.says(talk(["me", "ann"])); stranger.says(alone()); stranger.says(talk(["me", "ann", "eve"], { id: "talk-2" })); assert.deepEqual([stranger.mic(), stranger.shown.at(-1)], [false, null]);
  const late = office(); late.says(talk(["me", "ann"])); late.says(alone()); late.pass(LEFT_ALONE_RETURN_MS + 1_000); assert.equal(late.shown.at(-1), null); late.says(talk(["me", "ann"], { id: "talk-2" })); assert.equal(late.mic(), false);
});
test("left alone, the person can keep the microphone off; one that was off stays off without a word; a meeting room is no such case", () => {
  const f = office(); f.says(talk(["me", "ann"])); f.says(alone()); f.intent.dismiss(); assert.equal(f.shown.at(-1), null); f.says(talk(["me", "ann"], { id: "talk-2" })); assert.equal(f.mic(), false);
  const off = office(false); off.says(talk(["me", "ann"])); off.says(alone()); off.says(talk(["me", "ann"], { id: "talk-2" })); assert.deepEqual([off.mic(), off.shown], [false, []]);
  const room = office(); room.says(talk(["me", "ann"], { kind: "meeting" })); void room.session.setMuted(false); room.says(alone()); assert.deepEqual([room.mic(), room.shown], [false, []]);
});
test("the watcher of the microphone hears where the person belongs, and the same people after a loss are no new conversation", () => {
  const f = office(), heard: string[] = []; f.intent.onArrived = ({ admitted, newLease }, maySpeak) => heard.push(`${admitted ? "in" : "out"}${newLease ? " new" : ""}${maySpeak ? " speaks" : ""}`);
  f.says(talk(["me", "ann"], { kind: "meeting", lease: "first" })); f.says(alone()); assert.deepEqual(heard, ["in new speaks", "out"]);
  f.says(talk(["me", "ann"], { kind: "meeting", lease: "first" })); f.session.setMuted(false); f.lose(); heard.length = 0;
  f.says(talk(["me", "ann"], { id: "talk-2", kind: "meeting", incarnation: "run-2", lease: "second" })); assert.deepEqual(heard, ["in speaks"]);
});
