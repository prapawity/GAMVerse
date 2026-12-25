import assert from "node:assert/strict";
import test from "node:test";
import { isConnectionCheckGrant, isConnectionCheckRequest, isVoiceProblemReport } from "./voiceCheck.js";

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
  assert.equal(isConnectionCheckGrant({ url: "wss://voice", speak: "a", listen: "b" }), true);
  assert.equal(isConnectionCheckGrant({ url: "wss://voice", speak: "a" }), false);
});
