import assert from "node:assert/strict";
import test from "node:test";
import { voiceProblemText, voiceServerText } from "./voiceHealthText";

test("the maintainer reads since when the voice server is silent", () => {
  assert.equal(voiceServerText("ready", null), null); assert.equal(voiceServerText(null, null), null);
  assert.equal(voiceServerText("unavailable", new Date(2026, 0, 1, 10, 42).getTime()), "Does not answer since 10:42. Nobody can talk.");
});
test("the maintainer reads how many people had no voice; not known is not zero", () => {
  const label = "Could not connect to voice · 24h";
  assert.deepEqual(voiceProblemText(null), { label, value: "Not known" }); assert.deepEqual(voiceProblemText({ people: 0, blocked: 0 }), { label, value: "0" });
  assert.deepEqual(voiceProblemText({ people: 3, blocked: 2 }), { label: `${label}, 2 blocked by their network`, value: "3" });
});
