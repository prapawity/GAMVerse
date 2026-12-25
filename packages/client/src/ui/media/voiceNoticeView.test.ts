import assert from "node:assert/strict";
import test from "node:test";
import { voiceNoticeView } from "./voiceNoticeView";

const fine = { connecting: false, reconnecting: false, problem: null, microphone: null, canTurnOn: true };
test("nothing is said while voice works, and one sentence with its button while it does not", () => {
  assert.equal(voiceNoticeView(fine), null);
  assert.equal(voiceNoticeView({ ...fine, connecting: true })!.text, "voiceLine.connecting");
  assert.deepEqual(voiceNoticeView({ ...fine, reconnecting: true, problem: "line" }), { text: "voiceLine.reconnecting", actions: ["tryNow"] });
  assert.equal(voiceNoticeView({ ...fine, connecting: true, problem: "blocked" })!.text, "voiceLine.blocked");
  assert.equal(voiceNoticeView({ ...fine, reconnecting: true, problem: "noAnswer" })!.text, "voiceLine.noAnswer");
});
test("a microphone that a loss has switched off is named, with the button that turns it on", () => {
  assert.deepEqual(voiceNoticeView({ ...fine, microphone: "waiting" }), { text: "voiceLine.micWaiting", actions: ["turnOn", "leaveOff"] });
  assert.deepEqual(voiceNoticeView({ ...fine, microphone: "off" }), { text: "voiceLine.micOff", actions: ["turnOn", "close"] });
  assert.deepEqual([voiceNoticeView({ ...fine, microphone: "waiting", canTurnOn: false })!.actions, voiceNoticeView({ ...fine, microphone: "off", canTurnOn: false })!.actions], [["leaveOff"], ["close"]], "alone there is nobody to speak to");
  assert.equal(voiceNoticeView({ ...fine, reconnecting: true, microphone: "waiting" })!.text, "voiceLine.reconnecting", "without voice the button could do nothing");
});
