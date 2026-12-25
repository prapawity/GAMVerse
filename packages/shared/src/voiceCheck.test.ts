import assert from "node:assert/strict";
import test from "node:test";
import { isConnectionCheckGrant, isConnectionCheckRequest, isVoiceProblemReport, readVoiceServerState } from "./voiceCheck.js";

const report = { reason: "blocked", way: null, browser: "chrome" };
test("a voice report says only that voice failed and how; anything else in it is refused", () => {
  assert.equal(isVoiceProblemReport(report), true);
  assert.equal(isVoiceProblemReport({ ...report, reason: "no-sound", way: "443" }), true);
  for (const value of [null, [], {}, { ...report, reason: "slow" }, { ...report, way: "10.0.0.1" }, { ...report, way: undefined }, { ...report, browser: "Chrome 140 on ANNAS-LAPTOP" },
    { ...report, address: "10.0.0.1" }, { ...report, device: "Headset" }, { ...report, username: "anna" }, { ...report, officeId: "6ab38a35-5227-4e93-99e1-d23624810a7b" }])
    assert.equal(isVoiceProblemReport(value), false, JSON.stringify(value));
});
test("a connection check asks for one office and gets an address with two tickets", () => {
  assert.equal(isConnectionCheckRequest({ officeId: "6ab38a35-5227-4e93-99e1-d23624810a7b" }), true);
  for (const value of [null, {}, { officeId: "office" }, { officeId: "6ab38a35-5227-4e93-99e1-d23624810a7b", room: "office-1-meeting-2" }]) assert.equal(isConnectionCheckRequest(value), false);
  const grant = { url: "wss://voice", speak: "a", listen: "b", voiceAnswers: null };
  assert.equal(isConnectionCheckGrant(grant), true); assert.equal(isConnectionCheckGrant({ ...grant, voiceAnswers: true }), true);
  for (const value of [null, { ...grant, listen: undefined }, { ...grant, speak: "" }, { ...grant, voiceAnswers: "yes" }]) assert.equal(isConnectionCheckGrant(value), false);
});
test("the state of the voice server is not known unless the other server says it clearly", () => {
  assert.deepEqual(readVoiceServerState({ answers: true, silentSinceMs: 5 }), { answers: true, silentSinceMs: null });
  assert.deepEqual(readVoiceServerState({ answers: false, silentSinceMs: 5 }), { answers: false, silentSinceMs: 5 });
  for (const value of [undefined, null, "ready", {}, { answers: "no", silentSinceMs: 5 }]) assert.deepEqual(readVoiceServerState(value), { answers: null, silentSinceMs: null });
});
