import assert from "node:assert/strict";
import test from "node:test";
import { ANSWER_TIMEOUT_MS, CONFIRMATION_MS, JourneyTracker, type JourneyView } from "./journeyTracker";

const PRESSED = { x: 8, z: 12 }, REACHED = { x: 7.5, z: 12 };
const pressed = (requestId = "one") => { const tracker = new JourneyTracker(); tracker.ask(requestId, PRESSED); return tracker; };
const shows = (tracker: JourneyTracker, view: JourneyView) => assert.deepEqual(tracker.view, view);

test("a press marks the ground and offers Stop at once, before the office has answered", () => {
  shows(pressed(), { active: true, destination: PRESSED, news: { kind: "searching" }, problem: false, endsInMs: ANSWER_TIMEOUT_MS });
});

test("the mark moves to the place where the walk really ends, and goes on arrival", () => {
  const tracker = pressed();
  assert.equal(tracker.receive({ status: "started", requestId: "one", destination: REACHED }), true);
  shows(tracker, { active: true, destination: REACHED, news: { kind: "walking" }, problem: false, endsInMs: null });
  tracker.receive({ status: "arrived", requestId: "one" });
  shows(tracker, { active: false, destination: null, news: { kind: "arrived" }, problem: false, endsInMs: CONFIRMATION_MS });
  tracker.timeUp();
  assert.equal(tracker.view.news, null);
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
  assert.deepEqual(tracker.view.news, { kind: "walking", aim: "person", person: "Ada" });
  assert.equal(tracker.view.active, true);
  tracker.receive({ status: "arrived", aim: "person", name: "Ada" });
  assert.deepEqual(tracker.view.news, { kind: "arrived", aim: "person", person: "Ada" });
});

test("leaving a talk clears only the arrival with a person, without waiting for its timer", () => {
  const tracker = pressed();
  tracker.receive({ status: "started", requestId: "one", aim: "person", name: "Ada" });
  tracker.leftTalk();
  assert.equal(tracker.view.active, true);
  tracker.receive({ status: "arrived", requestId: "one", aim: "person", name: "Ada" });
  assert.equal(tracker.view.news?.kind, "arrived");
  tracker.leftTalk();
  assert.deepEqual(tracker.view, new JourneyTracker().view);
  for (const status of ["arrived", "unreachable"] as const) {
    tracker.ask("desk", PRESSED);
    assert.ok(tracker.receive({ status, requestId: "desk", aim: "desk" }));
    const before = tracker.view;
    tracker.leftTalk();
    assert.equal(tracker.view, before);
  }
});

test("a reason why somebody cannot get there stays until it is closed or another way is chosen", () => {
  const tracker = pressed();
  tracker.receive({ status: "unreachable", requestId: "one", reason: "locked" });
  shows(tracker, { active: false, destination: null, news: { kind: "stopped", reason: "locked" }, problem: true, endsInMs: null });
  tracker.timeUp();
  assert.equal(tracker.view.problem, true, "no clock takes a problem away");
  tracker.close();
  assert.equal(tracker.view.news, null);
  tracker.ask("two", null);
  tracker.receive({ status: "blocked", requestId: "two", reason: "in-the-way" });
  tracker.ask("three", PRESSED);
  assert.equal(tracker.view.problem, false);
});

test("whoever stops sees it at once and needs no message about it", () => {
  const tracker = pressed();
  tracker.stop();
  assert.equal(tracker.view.active, false);
  assert.equal(tracker.view.news, null);
  // The office had answered before it read the Stop.
  tracker.receive({ status: "started", requestId: "one", destination: REACHED });
  tracker.receive({ status: "cancelled", requestId: "one" });
  shows(tracker, { active: false, destination: null, news: null, problem: false, endsInMs: null });
});

test("an office that does not answer is said, and its late answer still counts", () => {
  const tracker = pressed();
  tracker.timeUp();
  assert.deepEqual(tracker.view.news, { kind: "noAnswer" });
  assert.equal(tracker.view.active, false);
  tracker.receive({ status: "started", requestId: "one", destination: REACHED });
  assert.equal(tracker.view.active, true);
});

test("messages that cannot be read are ignored, and leaving the office clears all", () => {
  const tracker = pressed();
  for (const payload of [null, "started", { status: "unknown" }, { status: "started", requestId: "one", destination: { x: "8", z: 1 } }]) assert.equal(tracker.receive(payload), false);
  tracker.reset();
  shows(tracker, { active: false, destination: null, news: null, problem: false, endsInMs: null });
});

test("a reason of a newer office falls back to the usual one, and a walk that the office itself ended is said", () => {
  const tracker = pressed();
  tracker.receive({ status: "unreachable", requestId: "one", reason: "flooded", name: "Ada" });
  assert.deepEqual(tracker.view.news, { kind: "stopped", reason: "no-way", person: "Ada" });
  tracker.ask("two", null);
  tracker.receive({ status: "blocked", requestId: "two" });
  assert.deepEqual(tracker.view.news, { kind: "stopped", reason: "in-the-way" });
  tracker.ask("three", null);
  tracker.receive({ status: "cancelled", requestId: "three", message: "The desks were moved." });
  assert.deepEqual(tracker.view.news, { kind: "mapChanged" });
  assert.equal(tracker.view.problem, true);
});

test("desk requests deduplicate immediately, but a ground press before acknowledgement replaces them", () => {
  const tracker = new JourneyTracker();
  assert.equal(tracker.goingToDesk("mine"), false);
  assert.equal(tracker.ask("home-one", null, "mine"), true);
  assert.equal(tracker.ask("duplicate", null, "mine"), false);
  assert.equal(tracker.goingToDesk("mine"), true);
  assert.equal(tracker.goingToDesk("other"), false);
  tracker.ask("ground", PRESSED);
  assert.equal(tracker.goingToDesk("mine"), false);
  assert.equal(tracker.receive({ status: "started", requestId: "home-one", aim: "desk" }), false);
  tracker.ask("home-two", null, "mine");
  assert.equal(tracker.goingToDesk("mine"), true);
  tracker.receive({ status: "started", requestId: "home-two", aim: "desk" });
  assert.equal(tracker.ask("duplicate-walking", null, "mine"), false);
  assert.equal(tracker.goingToDesk("mine"), true);
  tracker.receive({ status: "arrived", requestId: "home-two", aim: "desk" });
  assert.equal(tracker.goingToDesk("mine"), false);
});

test("desk deduplication releases on terminal events, timeout, reset and another request", () => {
  for (const status of ["cancelled", "arrived", "blocked", "unreachable"] as const) {
    const tracker = new JourneyTracker();
    tracker.ask("home", null, "mine");
    tracker.receive({ status, requestId: "home", aim: "desk" });
    assert.equal(tracker.goingToDesk("mine"), false, status);
  }
  for (const end of ["timeUp", "reset", "stop"] as const) {
    const tracker = new JourneyTracker();
    tracker.ask("home", null, "mine");
    tracker[end]();
    assert.equal(tracker.goingToDesk("mine"), false, end);
  }
  const tracker = new JourneyTracker();
  tracker.receive({ status: "started", aim: "desk" });
  assert.equal(tracker.goingToDesk("mine"), true, "server-started home walk");
  tracker.ask("follow", null);
  assert.equal(tracker.goingToDesk("mine"), false, "following replaces home immediately");
});

test("changing status, stopping or leaving the office retires old restroom route replies", () => {
 for(const cancel of ["cancelRestroom","stop","reset"] as const) {
  const tracker=new JourneyTracker();tracker.ask("restroom-one",null,undefined,"restroom");
  tracker[cancel]();
  assert.equal(tracker.receive({status:"started",aim:"restroom",requestId:"restroom-one",destination:REACHED}),false);
  assert.equal(tracker.view.active,false);
 }
});

test("restroom failures retain their aim for localized feedback and cannot cancel unrelated travel", () => {
 const tracker=new JourneyTracker();tracker.ask("restroom-one",null,undefined,"restroom");
 tracker.receive({status:"unreachable",reason:"no-way",requestId:"restroom-one"});
 assert.deepEqual(tracker.view.news,{kind:"stopped",reason:"no-way",aim:"restroom"});
 tracker.ask("place",PRESSED);assert.equal(tracker.cancelRestroom(),false);
 assert.equal(tracker.receive({status:"started",aim:"restroom",requestId:"restroom-one"}),false);
 assert.equal(tracker.view.active,true);
});
