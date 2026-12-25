import assert from "node:assert/strict";
import test from "node:test";
import { retainable } from "./voiceMediaTracks.ts";

type Publication = Parameters<typeof retainable>[0];
const track = {};
const publication = (change: Record<string, unknown> = {}) => ({ track, isMuted: false, source: "microphone", ...change }) as unknown as Publication;

test("a microphone that was switched off is never sent again in the next room", () => {
  assert.equal(retainable(publication(), true), null);
  assert.deepEqual(retainable(publication(), false), { track, source: "microphone" });
});

test("a camera goes on without the microphone, with the options it was sent with", () => {
  const options = { simulcast: true };
  assert.deepEqual(retainable(publication({ source: "camera", options }), true), { track, source: "camera", options });
});

test("what is muted, already gone or of an unknown kind is not kept", () => {
  for (const change of [{ isMuted: true }, { track: undefined }, { source: "unknown" }]) assert.equal(retainable(publication(change), false), null);
});
