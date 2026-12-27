import assert from "node:assert/strict";
import test from "node:test";
import { steps } from "../frame/nextStep";
import { EMPTY_STATE } from "../frame/look/emptyState";
import { voiceNoticeView } from "../media/voiceNoticeView";
import { voiceMatter } from "./voiceMatter";

const fine = { connecting: false, reconnecting: false, problem: null, microphone: null, canTurnOn: true };
const shown = (part: Partial<Parameters<typeof voiceNoticeView>[0]>) => { const step = steps({ ...EMPTY_STATE, matters: [voiceMatter(voiceNoticeView({ ...fine, ...part })!)] })[0]!; return [step.text[0], step.main?.wish ?? null, (step.others ?? []).map(act => [act.word[0], act.wish])]; };

test("a voice line that does not work is said with its reason and the button that tries again", () => {
  assert.deepEqual(shown({ reconnecting: true, problem: "line" }), ["voiceLine.reconnecting", ["tryVoiceAgain"], [["close", ["putAway", "news voiceLost"]]]]);
  assert.deepEqual(shown({ reconnecting: true, problem: "noAnswer" }), ["voiceLine.noAnswer", ["tryVoiceAgain"], [["close", ["putAway", "news voiceLost"]]]]);
  assert.deepEqual(shown({ reconnecting: true, problem: "blocked" }), ["voiceLine.blocked", ["tryVoiceAgain"], [["close", ["putAway", "trouble voiceBlocked"]]]]);
  assert.deepEqual(shown({ connecting: true }), ["voiceLine.connecting", null, []]);
});

test("a microphone that waits for the others can be turned on now or left off, and alone it can still be left off", () => {
  const leave = ["putAway", "trouble micAfterLoss"];
  assert.deepEqual(shown({ microphone: "waiting" }), ["voiceLine.micWaiting", ["setMic", true], [["voiceLine.leaveOff", leave]]]);
  assert.deepEqual(shown({ microphone: "waiting", canTurnOn: false }), ["voiceLine.micWaiting", leave, []]);
  assert.deepEqual(shown({ microphone: "off" }), ["voiceLine.micOff", ["setMic", true], [["close", leave]]]);
  assert.deepEqual(shown({ microphone: "off", canTurnOn: false }), ["voiceLine.micOff", leave, []]);
});

test("left alone the microphone comes back by itself, and one can say that it stays off", () => assert.deepEqual(shown({ microphone: "alone" }), ["voiceLine.micAlone", ["putAway", "trouble micAfterLoss"], []]));
