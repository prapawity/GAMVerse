import assert from "node:assert/strict";
import test from "node:test";
import { JOURNEY_WORDS, isJourneyStatus, isMovedAside, isSeatOffer, isValidAutoMoveInput, isValidRestroomInput, isValidSitInput, isValidTargetPlayerInput, journeySentence, type JourneyReason } from "./journeys.js";

test("restroom requests carry only a correlated press, never a client-picked destination or identity", () => {
  for (const value of [{}, { requestId: "restroom-1" }]) assert.equal(isValidRestroomInput(value), true);
  for (const value of [null, [], "restroom", { x: 2, z: 3 }, { zoneId: "room" }, { username: "victim" }, { requestId: "" }, { requestId: 1 }, { requestId: "x".repeat(65) }]) assert.equal(isValidRestroomInput(value), false);
});

test("a journey is asked for with finite numbers, short names and nothing else that counts", () => {
  assert.ok(isValidAutoMoveInput({ x: 1, z: -2.5 }));
  assert.ok(isValidAutoMoveInput({ x: 1, z: 2, doubleClick: true }));
  assert.equal(isValidAutoMoveInput({ x: 1, z: 2, doubleClick: 3 }), false);
  assert.ok(isValidAutoMoveInput({ x: 1, z: 2, randomVehicle: true, requestId: "press-1" }), "older pages still send randomVehicle");
  for (const bad of [null, [], "1,2", { x: 1 }, { x: Infinity, z: 0 }, { x: "1", z: 2 }, { x: 1, z: 2, randomVehicle: 1 }, { x: 1, z: 2, requestId: "" }, { x: 1, z: 2, requestId: "x".repeat(65) }, { x: 1, z: 2, requestId: 7 }]) assert.equal(isValidAutoMoveInput(bad), false, JSON.stringify(bad));
  assert.ok(isValidTargetPlayerInput({ targetSessionId: "abc", requestId: "press-2" }));
  for (const bad of [undefined, {}, { targetSessionId: "" }, { targetSessionId: "x".repeat(129) }, { targetSessionId: "a", requestId: {} }]) assert.equal(isValidTargetPlayerInput(bad), false, JSON.stringify(bad));
  assert.ok(isValidSitInput({ seatId: "chair#0" }));
  for (const bad of [null, "chair", { seatId: "" }, { seatId: "x".repeat(201) }, { seatId: 1 }]) assert.equal(isValidSitInput(bad), false, JSON.stringify(bad));
});

test("each end of a journey has a sentence, and a person is called by name", () => {
  for (const reason of Object.keys(JOURNEY_WORDS.problems) as JourneyReason[]) {
    const sentence = journeySentence({ status: "unreachable", reason, name: "Malee" })!;
    assert.ok(sentence.length > 10 && !sentence.includes("{"), sentence);
  }
  assert.equal(journeySentence({ status: "unreachable", reason: "locked", name: "Malee" }), "Malee's room is locked. You can send a message instead.");
  assert.equal(journeySentence({ status: "unreachable", reason: "locked" }), "This room is locked.");
  assert.equal(journeySentence({ status: "blocked" }), JOURNEY_WORDS.problems["in-the-way"]);
  assert.equal(journeySentence({ status: "started", name: "Malee" }), "Walking to Malee");
  assert.equal(journeySentence({ status: "arrived", name: "Malee" }), "You are with Malee");
  assert.equal(journeySentence({ status: "cancelled" }), null, "whoever stops a walk knows it");
  assert.equal(journeySentence({ status: "cancelled", message: "The desks changed." }), "The desks changed.");
});

test("a page takes only answers that it understands, also from a newer server", () => {
  assert.ok(isJourneyStatus({ status: "started", destination: { x: 1, z: 2 }, requestId: "press-1", name: "Malee", aim: "person" }));
  const newer = { status: "unreachable", reason: "a-new-reason" };
  assert.ok(isJourneyStatus(newer));
  assert.equal(journeySentence(newer as never), JOURNEY_WORDS.problems["no-way"]);
  for (const bad of [null, {}, { status: "gone" }, { status: "started", destination: null }, { status: "started", destination: { x: "1", z: 2 } }, { status: "arrived", name: 4 }]) assert.equal(isJourneyStatus(bad), false, JSON.stringify(bad));
});

test("a page takes only seat offers and moves aside that it understands", () => {
  assert.ok(isMovedAside({ why: "placed" }) && isMovedAside({ why: "shut-in" }));
  for (const bad of [null, "placed", {}, { why: "toString" }]) assert.equal(isMovedAside(bad), false, JSON.stringify(bad));
  assert.ok(isSeatOffer(null));
  assert.ok(isSeatOffer({ seatId: "chair#0", lie: false }));
  for (const bad of [undefined, "chair", {}, { seatId: "", lie: true }, { seatId: "chair" }]) assert.equal(isSeatOffer(bad), false, JSON.stringify(bad));
});

test("journey movement acknowledgment accepts legacy omission and uint32 including initial zero",()=>{
  assert.ok(isJourneyStatus({status:"started"}));
  for(const lastMoveSeq of [0,1,0xffffffff]) assert.ok(isJourneyStatus({status:"started",lastMoveSeq}));
  for(const lastMoveSeq of [-1,0x100000000,1.5,NaN,Infinity,"1",null]) assert.equal(isJourneyStatus({status:"started",lastMoveSeq}),false,String(lastMoveSeq));
});
