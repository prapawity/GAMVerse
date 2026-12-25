import assert from "node:assert/strict";
import test from "node:test";
import { SAVED_LOOK_WORDS, savedLookText } from "./savedLook";

test("a new character or companion is confirmed, and nothing is said when nothing changed", () => {
  const before = { character: "character-a", companion: "" };
  assert.equal(savedLookText(before, before), null);
  assert.equal(savedLookText(before, { ...before, character: "character-b" }), SAVED_LOOK_WORDS.character);
  assert.equal(savedLookText(before, { ...before, companion: "pet-cat" }), SAVED_LOOK_WORDS.companion);
  assert.equal(savedLookText({ ...before, companion: "pet-cat" }, before), SAVED_LOOK_WORDS.noCompanion);
  assert.equal(savedLookText(before, { character: "character-b", companion: "pet-cat" }), SAVED_LOOK_WORDS.both);
});
