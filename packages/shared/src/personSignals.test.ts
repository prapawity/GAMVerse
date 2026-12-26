import assert from "node:assert/strict";
import test from "node:test";
import { isValidDanceInput, isValidGestureInput, isValidHandThingInput } from "./personSignals.js";
import { GESTURES } from "./people/gestures.js";
import { HAND_THINGS } from "./people/things/index.js";

test("each catalog admits its own ids and the empty request to stop", () => {
  for (const { id } of GESTURES) assert.ok(isValidGestureInput({ id }), id);
  for (const { id } of HAND_THINGS) assert.ok(isValidHandThingInput({ id }), id);
  assert.ok(isValidGestureInput({ id: "" }));
  assert.ok(isValidHandThingInput({ id: "" }));
  assert.equal(isValidGestureInput({ id: "coffee" }), false);
  assert.equal(isValidHandThingInput({ id: "wave" }), false);
});

test("a signal needs a known string id, and dance takes only a true toggle", () => {
  for (const bad of [null, undefined, [], "wave", {}, { id: null }, { id: false }, { id: 1 }, { id: ["wave"] }, { id: "constructor" }, { id: "unknown" }]) {
    assert.equal(isValidGestureInput(bad), false);
    assert.equal(isValidHandThingInput(bad), false);
    assert.equal(isValidDanceInput(bad), false);
  }
  for (const toggle of ["true", 1, false, null]) assert.equal(isValidDanceInput({ toggle }), false);
  assert.ok(isValidDanceInput({ toggle: true }));
});
