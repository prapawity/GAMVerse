import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AvailabilityChip } from "./AvailabilityChip";
import { availabilityEffectLabel, customStatusFromFields, customStatusLabel } from "./AvailabilityPresentation";

Object.assign(globalThis, { React });
const NOW_MS = 1_000_000;
test("custom status preserves emoji and hides expired content at the boundary", () => {
  const status = { customStatusText: "Deep work", customStatusEmoji: "🎯", customStatusExpiresAtMs: NOW_MS };
  assert.equal(customStatusLabel(status, NOW_MS - 1), "🎯 Deep work");
  assert.equal(customStatusLabel(status, NOW_MS), null);
  assert.equal(customStatusLabel({ ...status, customStatusExpiresAtMs: 0 }, NOW_MS), "🎯 Deep work");
});
test("canonical empty fields have no custom status and zero means no expiry", () => {
  assert.equal(customStatusFromFields({}), null);
  assert.deepEqual(customStatusFromFields({ customStatusEmoji: "☕", customStatusExpiresAtMs: 0 }), { text: "", emoji: "☕", expiresAtMs: null });
});

test("a status says what it does to voice and offers the way back, without covering the office", () => {
  assert.equal(availabilityEffectLabel("do-not-disturb", "meeting"), "voice is off");
  assert.equal(availabilityEffectLabel("lunch", null), "your microphone is off, you still hear others");
  assert.equal(availabilityEffectLabel("in-meeting", "proximity"), "people nearby do not hear you");
  const chip = renderToStaticMarkup(React.createElement(AvailabilityChip, { status: "in-meeting", conversation: "meeting", disabled: false, onBack() {} }));
  assert.match(chip, /In meeting/); assert.match(chip, /your meeting stays connected/); assert.match(chip, /<button[^>]*>Back to Available/);
  assert.doesNotMatch(chip, /dialog|overlay/);
});
