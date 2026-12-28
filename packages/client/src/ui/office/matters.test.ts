import assert from "node:assert/strict";
import test from "node:test";
import type { MeetOffer } from "@gammyverse/shared";
import { NO_MICROPHONE_FACTS, type MicrophoneFacts } from "../media/microphoneCare";
import { microphoneNotice } from "../media/microphoneNotice";
import { awayName, journeyMatter, mattersOf, meetMatter, shownMatters, type MattersSource } from "./matters";
import { deliversNothing, ownMicMatter, ownMicNotice } from "./ownMic";
import { NOW } from "./testOffice";

const QUIET: MattersSource = {
  mySession: "s-me", myState: "free", soundHeld: false, journey: { active: false, news: null, problem: false }, following: null, followers: [], waves: [], offers: [], offersNowMs: NOW, meetNotice: null, meetError: null, room: { snapshot: null, name: "", error: null },
  recording: { state: "idle", isRequester: false, pendingConsent: null, consentCounts: null, error: null, notice: null }, voice: { line: null, notice: null, error: null, hearsNothing: false, ownMic: null, ownShare: null }, deskNews: { changed: null, freeDesk: null, problem: false }, seat: null, seated: false, beside: null, bookings: [], saveProblem: false,
};
const kinds = (part: Partial<MattersSource>) => mattersOf({ ...QUIET, ...part }).map((matter) => matter.kind);
const offer = (part: Partial<MeetOffer>): MeetOffer => ({ id: "o", kind: "join-me", state: "pending", expiresAtMs: NOW + 1, from: { sessionId: "s-ann", username: "ann", displayName: "Ann" }, to: { sessionId: "s-me", username: "me", displayName: "Me" }, ...part }) as MeetOffer;

test("a quiet office has nothing to say", () => assert.deepEqual(kinds({}), []));

test("a recording asks the others, and tells the one who began it how many agreed", () => {
  const recording = { ...QUIET.recording, state: "awaiting-consent" as const };
  assert.deepEqual(mattersOf({ ...QUIET, recording: { ...recording, pendingConsent: { requestId: "r", requesterName: "Ann" } } }), [{ kind: "recordAsk", id: "r", name: "Ann" }]);
  const [wait] = mattersOf({ ...QUIET, recording: { ...recording, isRequester: true, consentCounts: { accepted: 1, total: 3 } } });
  assert.deepEqual([wait.kind, "sub" in wait && wait.sub], ["news", ["record.waitingCount", { count: 1, all: 3 }]]);
});

test("a call rings for the one who is asked until its time is over; an unanswered one of mine is told", () => {
  assert.deepEqual(kinds({ offers: [offer({})] }), ["call"]);
  assert.deepEqual(kinds({ offers: [offer({ expiresAtMs: NOW })] }), []);
  const mine = { from: offer({}).to, to: offer({}).from };
  assert.deepEqual(kinds({ offers: [offer(mine)] }), ["calling"]);
  assert.deepEqual(kinds({ offers: [offer({ ...mine, state: "expired" })] }), ["noAnswer"]);
  assert.deepEqual(kinds({ offers: [offer({ state: "expired" })] }), []);
});

test("a locked room offers to knock, and my own knock is not asked of me", () => {
  const knock = (sessionId: string) => ({ id: "k", sessionId, username: "ann", displayName: "", state: "pending" }), room = (snapshot: object) => ({ room: { snapshot: { zoneId: "one", access: "open", pendingKnocks: [], ownKnock: null, ...snapshot } as never, name: "Room 1", error: null } });
  assert.deepEqual(kinds(room({ access: "blocked" })), ["locked"]);
  assert.deepEqual(kinds(room({ access: "blocked", ownKnock: { state: "pending" } })), ["knocking"]);
  assert.deepEqual(kinds(room({ pendingKnocks: [knock("s-ann"), knock("s-me")] })), ["knock"]);
});

test("a walk is one thing at a time: on the way, then how it ended", () => {
  assert.deepEqual(journeyMatter({ active: true, news: { kind: "walking", person: "Ann" } as never, problem: false }), { kind: "walkingTo", person: "Ann", name: "Ann" });
  assert.deepEqual(journeyMatter({ active: false, news: { kind: "stopped", reason: "locked", person: "Ann" } as never, problem: true }), { kind: "trouble", id: "walk", text: ["way.lockedPerson", { name: "Ann" }] });
  assert.equal(journeyMatter({ active: false, news: null, problem: false }), null);
});

test("who cannot reach me can be visited instead", () => {
  const matter = meetMatter({ kind: "no-way", name: "Ann", sessionId: "s-ann" } as never);
  assert.deepEqual("act" in matter && matter.act?.wish, ["visitInstead", "s-ann"]);
});

test("beside is offered independently of my status, and status alone cannot invent a return", () => {
  assert.deepEqual(kinds({ beside: "outside" }), ["besideTalk"]);
  assert.deepEqual(kinds({ beside: "outside", myState: "busy" }), ["besideTalk", "notFree"]);
  assert.deepEqual(kinds({ beside: null, myState: "meeting" }), ["notFree"]);
  for (const beside of ["outside", "listening"] as const) {
    assert.deepEqual(mattersOf({ ...QUIET, beside, myState: "meeting" }), [
      { kind: "besideTalk", listening: beside === "listening" },
      { kind: "notFree", state: "meeting", hearsNobody: false },
    ]);
  }
});

test("a late arrival cannot say I am with somebody after I have left", () => {
  const journey = { ...QUIET.journey, news: { kind: "arrived", person: "Ann" } as const };
  assert.deepEqual(kinds({ journey }), ["news"]);
  assert.deepEqual(kinds({ journey, beside: "outside" }), ["besideTalk"]);
  assert.deepEqual(kinds({ journey, beside: "listening" }), ["news", "besideTalk"]);
});

test("what was put away stays away while it is true, and is said again when it happens again", () => {
  const wave = mattersOf({ ...QUIET, waves: [{ senderUsername: "ann", senderName: "Ann" }] }), away = new Set([awayName(wave[0])]);
  const now = shownMatters(wave, away);
  assert.deepEqual(now.shown, []);
  assert.equal(now.away, away);
  assert.equal(shownMatters([], away).away.size, 0);
});

test("each thing that happens has its card", () => {
  const { voice, recording } = QUIET, first = (part: Partial<MattersSource>) => mattersOf({ ...QUIET, ...part })[0], mine = { from: offer({}).to, to: offer({}).from };
  assert.deepEqual(first({ soundHeld: true }), { kind: "soundHeld" });
  assert.deepEqual(first({ voice: { ...voice, line: { text: "voiceLine.reconnecting", actions: ["tryNow"] } } }), { kind: "news", id: "voiceLost", voiceLine: true, icon: "line", text: ["voiceLine.reconnecting"], act: { icon: "turn", word: ["tryAgain"], wish: ["tryVoiceAgain"] } });
  assert.deepEqual(first({ voice: { ...voice, error: "Microphone access was denied." } }), { kind: "deviceProblem", device: "mic", why: "blocked" });
  assert.deepEqual(first({ voice: { ...voice, notice: "Your microphone was muted by a colleague." } }), { kind: "trouble", id: "voice", voiceLine: true, text: ["media.micByOther"] });
  assert.deepEqual(first({ saveProblem: true }), { kind: "trouble", id: "state", text: ["done.notKept"] });
  assert.deepEqual(first({ room: { snapshot: null, name: "", error: "no" } }), { kind: "trouble", id: "room", text: ["media.failed"] });
  assert.deepEqual(first({ offers: [offer({ ...mine, state: "declined" })] }), { kind: "trouble", id: "offer o", text: ["meet.declined", { name: "Ann" }], act: { icon: "letter", word: ["people.write"], wish: ["write", "ann"] } });
  assert.deepEqual(first({ followers: [{ followerSessionId: "s-ann", followerName: "Ann" }] }), { kind: "followed", id: "s-ann", name: "Ann" });
  assert.deepEqual(first({ following: { person: "ann", name: "Ann" } }), { kind: "following", person: "ann", name: "Ann" });
  assert.deepEqual(first({ recording: { ...recording, error: "Screen capture was cancelled." } }), { kind: "trouble", id: "record", text: ["record.failed"] });
  const wait = first({ recording: { ...recording, state: "awaiting-consent", isRequester: true } });
  assert.deepEqual("act" in wait && wait.act?.wish, ["record", false], "the one button takes my question back");
});

test("what is wrong with my own mic is said once, and better than the refusal of the browser", () => {
  const { voice } = QUIET, of = (facts: Partial<MicrophoneFacts>) => ownMicMatter(microphoneNotice({ ...NO_MICROPHONE_FACTS, ...facts }), "another mic");
  assert.equal(of({}), null);
  const ownMic = of({ stopped: "gone", canTurnOn: true });
  assert.deepEqual([ownMic?.kind, ownMic && "acts" in ownMic && ownMic.acts.map(({ wish }) => wish)], ["ownMic", [["helpMic", "turnOn"], ["helpMic", "choose"], ["helpMic", "leaveOff"]]]);
  assert.deepEqual(kinds({ voice: { ...voice, ownMic, error: "No microphone was found." } }), ["ownMic"]);
  assert.deepEqual(kinds({ voice: { ...voice, ownMic, error: "No camera was found." } }), ["ownMic", "deviceProblem"]);
  assert.deepEqual(kinds({ voice: { ...voice, ownMic: of({ found: { id: "usb", name: "" } }), error: "No microphone was found." } }), ["micNews", "deviceProblem"]);
  assert.deepEqual((of({ found: { id: "usb", name: "" } }) as { text: unknown }).text, ["sound.found", { name: "another mic" }]);
  const taken = of({ interrupted: true }); assert.ok(taken && "acts" in taken && taken.acts.length === 1, "a phone shows only what has a button");
});

test("a mic that was taken away or gives only silence is not heard, a new mic changes nothing about that", () => {
  assert.deepEqual([{}, { on: true }, { on: true, interrupted: true }, { on: true, silent: true }].map((facts) => deliversNothing({ ...NO_MICROPHONE_FACTS, ...facts })), [false, false, true, true]);
});

test("a mic that a loss has switched off is explained once: by the loss, not by a new conversation", () => {
  const facts = { ...NO_MICROPHONE_FACTS, canTurnOn: true, offInNewGroup: true };
  assert.deepEqual([ownMicNotice(facts, false)?.text, ownMicNotice(facts, true)?.text], ["sound.offInNewGroup", undefined]);
  assert.equal(ownMicNotice({ ...facts, stopped: "gone" }, true)?.text, "sound.gone", "a broken one is still told");
});

 test("walking to a numbered meeting says the actual meeting rather than a generic destination", () => {
  assert.deepEqual(journeyMatter({ active:true, news:{kind:"walking"},problem:false, place:"Meeting room room 10 · People" }),{kind:"walking",to:"Meeting room room 10 · People"});
});

test("a restroom route failure states that no restroom is reachable", () => {
 assert.deepEqual(journeyMatter({active:false,news:{kind:"stopped",reason:"no-way",aim:"restroom"},problem:true}),{kind:"trouble",id:"walk",text:["status.restroomUnavailable"]});
});
