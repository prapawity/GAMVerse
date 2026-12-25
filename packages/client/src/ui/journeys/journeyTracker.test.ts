import assert from "node:assert/strict";
import test from "node:test";
import { JOURNEY_WORDS } from "@gammyverse/shared";
import { ANSWER_TIMEOUT_MS, CONFIRMATION_MS, JourneyTracker, type JourneyView } from "./journeyTracker";

const PRESSED = { x: 8, z: 12 }, REACHED = { x: 7.5, z: 12 };
const pressed = (requestId = "one") => { const tracker = new JourneyTracker(); tracker.ask(requestId, PRESSED); return tracker; };
const shows = (tracker: JourneyTracker, view: JourneyView) => assert.deepEqual(tracker.view, view);

test("a press marks the ground and offers Stop at once, before the office has answered", () => {
  shows(pressed(), { active: true, destination: PRESSED, sentence: JOURNEY_WORDS.searching, problem: false, endsInMs: ANSWER_TIMEOUT_MS });
});

test("the mark moves to the place where the walk really ends, and goes on arrival", () => {
  const tracker = pressed();
  assert.equal(tracker.receive({ status: "started", requestId: "one", destination: REACHED }), true);
  shows(tracker, { active: true, destination: REACHED, sentence: JOURNEY_WORDS.walking, problem: false, endsInMs: null });
  tracker.receive({ status: "arrived", requestId: "one" });
  shows(tracker, { active: false, destination: null, sentence: JOURNEY_WORDS.arrived, problem: false, endsInMs: CONFIRMATION_MS });
  tracker.timeUp();
  assert.equal(tracker.view.sentence, null);
});

test("the answer to an older press changes nothing about the newer one", () => {
  const tracker = pressed();
  tracker.receive({ status: "started", requestId: "one", destination: REACHED });
  tracker.ask("two", { x: 30, z: 40 });
  for (const status of ["cancelled", "arrived", "unreachable", "started"]) assert.equal(tracker.receive({ status, requestId: "one" }), false, status);
  assert.deepEqual(tracker.view.destination, { x: 30, z: 40 });
  tracker.receive({ status: "started", requestId: "two", destination: { x: 30, z: 40 } });
  assert.equal(tracker.receive({ status: "cancelled", requestId: "one" }), false);
  assert.equal(tracker.view.active, true);
});

test("a walk that the office starts, as after an accepted invitation, is shown and can be stopped too", () => {
  const tracker = new JourneyTracker();
  tracker.receive({ status: "started", aim: "person", name: "Ada", destination: REACHED });
  assert.equal(tracker.view.sentence, "Walking to Ada");
  assert.equal(tracker.view.active, true);
  tracker.receive({ status: "arrived", aim: "person", name: "Ada" });
  assert.equal(tracker.view.sentence, "You are with Ada");
});

test("a reason why somebody cannot get there stays until it is closed or another way is chosen", () => {
  const tracker = pressed();
  tracker.receive({ status: "unreachable", requestId: "one", reason: "locked" });
  shows(tracker, { active: false, destination: null, sentence: JOURNEY_WORDS.problems.locked, problem: true, endsInMs: null });
  tracker.timeUp();
  assert.equal(tracker.view.problem, true, "no clock takes a problem away");
  tracker.close();
  assert.equal(tracker.view.sentence, null);
  tracker.ask("two", null);
  tracker.receive({ status: "blocked", requestId: "two", reason: "in-the-way" });
  tracker.ask("three", PRESSED);
  assert.equal(tracker.view.problem, false);
});

test("whoever stops sees it at once and needs no message about it", () => {
  const tracker = pressed();
  tracker.stop();
  assert.equal(tracker.view.active, false);
  assert.equal(tracker.view.sentence, null);
  // The office had answered before it read the Stop.
  tracker.receive({ status: "started", requestId: "one", destination: REACHED });
  tracker.receive({ status: "cancelled", requestId: "one" });
  shows(tracker, { active: false, destination: null, sentence: null, problem: false, endsInMs: null });
});

test("an office that does not answer is said, and its late answer still counts", () => {
  const tracker = pressed();
  tracker.timeUp();
  assert.equal(tracker.view.sentence, JOURNEY_WORDS.noAnswer);
  assert.equal(tracker.view.active, false);
  tracker.receive({ status: "started", requestId: "one", destination: REACHED });
  assert.equal(tracker.view.active, true);
});

test("messages that cannot be read are ignored, and leaving the office clears all", () => {
  const tracker = pressed();
  for (const payload of [null, "started", { status: "unknown" }, { status: "started", requestId: "one", destination: { x: "8", z: 1 } }]) assert.equal(tracker.receive(payload), false);
  tracker.reset();
  shows(tracker, { active: false, destination: null, sentence: null, problem: false, endsInMs: null });
});
