import assert from "node:assert/strict";
import test from "node:test";
import { officeFrameWishes, type OfficeActs, type OfficeNow } from "./officeFrameWishes";
import { person, zone } from "./testOffice";

/** Writes down every act and everything that is opened or said. */
function office(part: Partial<OfficeNow> = {}, answers: Readonly<Record<string, unknown>> = {}) {
  const log: string[] = [];
  const recorder = (path: string): unknown => new Proxy(() => undefined, {
    get: (_, name) => recorder(path ? `${path}.${String(name)}` : String(name)),
    apply: (_, __, args: unknown[]) => { log.push([path, ...args.map((one) => typeof one === "string" ? one : JSON.stringify(one) ?? "-")].join(" ")); return answers[path] ?? true; },
  });
  const now: OfficeNow = { me: "me", here: [["s-ann", person("ann")]], zones: [zone("one")], seat: null, meetNotice: null, callers: { c: "ann" }, speaking: [], asked: [], noVoice: null, has3d: true, nextScreen: null, ...part };
  return { log, wishes: officeFrameWishes(now, recorder("ui") as never, recorder("") as OfficeActs) };
}

test("mic, camera and screen go on only where somebody can receive them, and always off", () => {
  const { log, wishes } = office({ noVoice: ["talk.needed"] });
  wishes.setMic(true); wishes.setCamera(true); wishes.setShare(true);
  assert.ok(log.length === 3 && log.every((line) => line.startsWith("ui.tell [\"talk.needed\"]")));
  log.length = 0;
  wishes.setMic(false); wishes.setCamera(false); wishes.setShare(false);
  assert.deepEqual(log, ["voice.mic false", "voice.camera false", "voice.share false"]);
});

test("a wish about somebody who has just left says so and sends nothing", () => {
  const { log, wishes } = office();
  wishes.wave("bob"); wishes.follow("bob"); wishes.askToCome("bob"); wishes.walkTo("bob");
  assert.equal(log.length, 4);
  assert.ok(log.every((line) => line.startsWith("ui.tell [\"way.leftPerson\"")));
});

test("the browser sends whom I want, never where I am", () => {
  const { log, wishes } = office();
  wishes.follow("ann"); wishes.wave("ann");
  assert.deepEqual(log, ["journeys.reset", 'send follow-player {"targetSessionId":"s-ann"}', 'send wave {"targetSessionId":"s-ann"}', "waves.dismiss ann"]);
});

test("a walk closes the panel only when it began", () => {
  const goes = office(), stays = office({}, { "journeys.toPlace": false });
  goes.wishes.goToRoom("one"); stays.wishes.goToRoom("one"); stays.wishes.goToRoom("gone");
  assert.equal(goes.log.at(-1), "ui.open null");
  assert.equal(stays.log.length, 2);
  assert.match(stays.log[1], /way\.roomGone/);
});

test("speaking to all: ask, take the question back, stop", () => {
  const asks = office(), waits = office({ asked: [{ id: "q", targetUsername: "ann" }] as never }), speaks = office({ speaking: ["ann"] });
  for (const { wishes } of [asks, waits, speaks]) wishes.askToSpeakToAll("ann");
  assert.match(asks.log[0], /"action":"request"/); assert.match(waits.log[0], /"action":"cancel","requestId":"q"/); assert.match(speaks.log[0], /"action":"stop"/);
});

test("a call: go drops my own walk, write opens the chat with the caller, and one that is gone does neither", () => {
  const go = office(), write = office(), gone = office({}, { "meet.act": false });
  go.wishes.answerCall("c", "go"); write.wishes.answerCall("c", "write"); gone.wishes.answerCall("c", "write");
  assert.deepEqual(go.log, ["meet.act c accept", "journeys.reset"]);
  assert.deepEqual(write.log, ["meet.act c decline", "ui.open chat", "ui.showChat dm:ann"]);
  assert.equal(gone.log.length, 1);
});

test("consent to a recording is what was pressed", () => {
  const { log, wishes } = office();
  wishes.answerRecording("r", false); wishes.answerRecording("r", true);
  assert.deepEqual(log, ["recording.answer false", "recording.answer true"]);
});

test("3D on a computer that cannot show it says why", () => {
  const { log, wishes } = office({ has3d: false });
  wishes.setView("eyes"); wishes.setView("2d");
  assert.match(log[0], /need3d/); assert.equal(log[1], "map.show 2d");
});

test("what has an owner is put away there, the rest only in this window", () => {
  const { log, wishes } = office();
  for (const step of ["done 1", "wave ann", "deviceProblem mic blocked", "trouble voice", "deskGiven", "trouble walk", "trouble meet", "trouble booking b1", "seat"]) wishes.putAway(step);
  assert.deepEqual(log, ["ui.setDone null", "waves.dismiss ann", "voice.forgetTrouble", "voice.forgetTrouble", "desks.forgetNews", "journeys.close", "meet.clearNotice", "bookings.closeNews b1", "ui.putAway seat"]);
});
