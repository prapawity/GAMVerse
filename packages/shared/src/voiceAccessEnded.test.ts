import assert from "node:assert/strict";
import test from "node:test";
import { readVoiceAccessEnded, writeVoiceAccessEnded } from "./voiceAccessEnded.js";

test("a voice room is told whose access has ended, and anything else is no such message", () => {
  assert.deepEqual(readVoiceAccessEnded(writeVoiceAccessEnded(["ben-0123", "มานี-4567"])), ["ben-0123", "มานี-4567"]);
  const bytes = (text: string) => new TextEncoder().encode(text);
  for (const text of ["", "{", "null", "[]", "{}", '{"identities":"ben"}', '{"identities":[]}', '{"identities":[1]}', '{"identities":["ben",""]}', JSON.stringify({ identities: ["x".repeat(201)] }), JSON.stringify({ identities: Array(1_001).fill("x") })])
    assert.equal(readVoiceAccessEnded(bytes(text)), null, text.slice(0, 40));
});
