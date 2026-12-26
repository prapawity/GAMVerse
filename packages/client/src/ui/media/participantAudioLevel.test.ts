import assert from "node:assert/strict";
import test from "node:test";
import { createParticipantAudioLevelControl, participantAudioLevel } from "./participantAudioLevel.js";

test("participant levels retain their existing ratio bounds", () => {
  assert.deepEqual([-1, 0, 0.7, 1.5, 2].map(participantAudioLevel), [0, 0, 0.7, 1.5, 1.5]);
});
test("level changes normalize the username and publish a copied map before persistence and speaker refresh", () => {
  const current = new Map([["someone", 0.5]]), levels = { current }, events: string[] = []; let shown: Map<string, number> | undefined;
  const choose = createParticipantAudioLevelControl(levels, value => { events.push("show"); shown = value; assert.equal(levels.current.get("alice"), 1.5); },
    value => { events.push("save"); assert.equal(value, current); }, () => { events.push("refresh"); });
  choose("ALICE", 4);
  assert.deepEqual(events, ["show", "save", "refresh"]); assert.notEqual(shown, current); assert.deepEqual([...shown!], [["someone", 0.5], ["alice", 1.5]]);
});
