import assert from "node:assert/strict";
import test from "node:test";
import { voiceProblemText, voiceServerText } from "./voiceHealthText";

test("the maintainer reads since when the voice server is silent", () => {
  assert.equal(voiceServerText("ready", null), null); assert.equal(voiceServerText(null, null), null);
  assert.equal(voiceServerText("unavailable", new Date(2026, 0, 1, 10, 42).getTime()), "Does not answer since 10:42. Nobody can talk.");
});
test("the maintainer reads how many people had no voice; not known is not zero", () => {
  assert.equal(voiceProblemText(null), "Not known"); assert.equal(voiceProblemText({ people: 0, blocked: 0 }), "0");
  assert.equal(voiceProblemText({ people: 3, blocked: 2 }), "3 (2 blocked by their network)");
});
