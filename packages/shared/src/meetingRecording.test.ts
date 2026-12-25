import assert from "node:assert/strict";
import test from "node:test";
import { isMeetingRecordingMessage } from "./meetingRecording.js";

test("recording messages are checked field by field", () => {
  const base = { zoneId: "meeting-1", requestId: "request-0000-0000-0001" };
  for (const action of ["request", "started", "stop", "status"]) assert.equal(isMeetingRecordingMessage({ ...base, action }), true);
  assert.equal(isMeetingRecordingMessage({ ...base, action: "consent", accepted: false }), true);
  for (const bad of [null, "stop", { ...base, action: "delete" }, { ...base, action: "consent" }, { ...base, action: "stop", accepted: true }, { ...base, action: "stop", extra: 1 },
    { ...base, action: "stop", requestId: "short" }, { ...base, action: "stop", zoneId: "a\nb" }, { ...base, action: "stop", zoneId: "x".repeat(129) }]) assert.equal(isMeetingRecordingMessage(bad), false);
});
