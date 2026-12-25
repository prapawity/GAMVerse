import assert from "node:assert/strict";
import test from "node:test";
import type { MeetOffer } from "@gammyverse/shared";
import { awayName, journeyMatter, mattersOf, meetMatter, shownMatters, type MattersSource } from "./matters";
import { NOW } from "./testOffice";

const QUIET: MattersSource = {
  mySession: "s-me", myState: "free", soundHeld: false, journey: { active: false, news: null, problem: false }, following: null, followers: [], waves: [], offers: [], offersNowMs: NOW, meetNotice: null, meetError: null, room: { snapshot: null, name: "", error: null },
  recording: { state: "idle", isRequester: false, pendingConsent: null, consentCounts: null, error: null, notice: null }, voice: { lost: false, notice: null, error: null, hearsNothing: false }, deskNews: { changed: null, freeDesk: null, problem: false }, seat: null, seated: false, beside: null, bookings: [], saveProblem: false,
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

test("beside a talk is said only while I am free; otherwise my state says it", () => {
  assert.deepEqual(kinds({ beside: "outside" }), ["besideTalk"]);
  assert.deepEqual(kinds({ beside: "outside", myState: "busy" }), ["notFree"]);
});

test("what was put away stays away while it is true, and is said again when it happens again", () => {
  const wave = mattersOf({ ...QUIET, waves: [{ senderUsername: "ann", senderName: "Ann" }] }), away = new Set([awayName(wave[0])]);
  const now = shownMatters(wave, away);
  assert.deepEqual(now.shown, []);
  assert.equal(now.away, away);
  assert.equal(shownMatters([], away).away.size, 0);
});
