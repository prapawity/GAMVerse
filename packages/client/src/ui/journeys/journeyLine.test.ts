import assert from "node:assert/strict";
import test from "node:test";
import type { MeetNotice } from "@gammyverse/shared";
import { journeyLine, type JourneyLineState } from "./journeyLine";

const QUIET: JourneyLineState = { journey: { active: false, sentence: null, problem: false }, meet: null, notice: null, seat: null, seated: false };
const WALKING = { active: true, sentence: "Walking to Ada", problem: false };
const meet = (kind: MeetNotice["kind"]): MeetNotice => ({ offerId: "offer", offerKind: "join-me", kind, sessionId: "bo", name: "Bo" });

test("nothing to say shows nothing", () => assert.equal(journeyLine(QUIET), null));

test("a walk offers Stop and nothing else, also beside a chair", () => {
  assert.deepEqual(journeyLine({ ...QUIET, journey: WALKING, seat: { seatId: "chair", lie: false }, meet: meet("no-way") }),
    { sentence: "Walking to Ada", button: { act: "stop", label: "Stop" }, close: null });
});

test("a chair and a bed are offered in words, and only while standing", () => {
  assert.deepEqual(journeyLine({ ...QUIET, seat: { seatId: "chair", lie: false } }), { sentence: null, button: { act: "sit", label: "Sit here" }, close: null });
  assert.deepEqual(journeyLine({ ...QUIET, seat: { seatId: "bed", lie: true } })?.button, { act: "sit", label: "Lie down" });
  assert.deepEqual(journeyLine({ ...QUIET, seated: true, seat: { seatId: "chair", lie: false } })?.button, { act: "stand", label: "Stand up" });
});

test("a problem can be closed; a confirmation leaves room for the chair beside it", () => {
  assert.deepEqual(journeyLine({ ...QUIET, journey: { active: false, sentence: "This room is locked.", problem: true } }), { sentence: "This room is locked.", button: null, close: "journey" });
  assert.deepEqual(journeyLine({ ...QUIET, journey: { active: false, sentence: "You are there", problem: false }, seat: { seatId: "chair", lie: false } }),
    { sentence: "You are there", button: { act: "sit", label: "Sit here" }, close: null });
});

test("somebody who cannot come is said by name, with the offer to walk there instead", () => {
  assert.deepEqual(journeyLine({ ...QUIET, meet: meet("no-way") }),
    { sentence: "There is no free way for Bo right now. You can walk to Bo yourself.", button: { act: "visit", label: "Walk to Bo" }, close: "meet" });
  assert.deepEqual(journeyLine({ ...QUIET, meet: meet("locked") }), { sentence: "Bo cannot come in, because your room is locked.", button: null, close: "meet" });
  assert.deepEqual(journeyLine({ ...QUIET, meet: meet("coming") }), { sentence: "Bo is on the way to you.", button: null, close: null });
});

test("news about somebody comes first, then short messages of the office, then what one knows already", () => {
  const there = { active: false, sentence: "You are there", problem: false };
  assert.equal(journeyLine({ ...QUIET, notice: "Wave sent to Bo" })?.sentence, "Wave sent to Bo");
  assert.equal(journeyLine({ ...QUIET, notice: "Wave sent to Bo", meet: meet("here") })?.sentence, "Bo is here.");
  assert.equal(journeyLine({ ...QUIET, journey: there, notice: "Something was placed here. We moved you beside it." })?.sentence, "Something was placed here. We moved you beside it.");
});
