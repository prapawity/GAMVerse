import assert from "node:assert/strict";
import test from "node:test";
import { microphoneButton } from "./microphoneButton";

const voice = { muted: true, connected: true, reconnecting: false, canPublish: true, disabledReason: null };

test("a microphone that is on can be switched off at any time and never looks off", () => {
  for (const change of [{}, { connected: false, reconnecting: true }, { connected: false }, { canPublish: false, disabledReason: "Listening only" }]) {
    const button = microphoneButton({ ...voice, muted: false, ...change });
    assert.deepEqual([button.disabled, button.active, button.label], [false, true, "Turn microphone off"], JSON.stringify(change));
  }
  assert.match(microphoneButton({ ...voice, muted: false, connected: false, reconnecting: true }).title, /on again as soon as voice is back/);
});

test("a microphone can be switched on only while voice works, and the button says why not", () => {
  assert.deepEqual(microphoneButton(voice), { label: "Turn microphone on", title: "Turn microphone on", active: false, disabled: false });
  assert.match(microphoneButton({ ...voice, connected: false, reconnecting: true }).title, /reconnecting/);
  assert.match(microphoneButton({ ...voice, connected: false }).title, /enter a voice zone/);
  assert.equal(microphoneButton({ ...voice, canPublish: false, disabledReason: "Listening only" }).title, "Listening only");
  for (const change of [{ connected: false }, { canPublish: false }]) assert.equal(microphoneButton({ ...voice, ...change }).disabled, true);
});

test("a microphone the computer has taken away does not look on, and can still be switched off", () => {
  const button = microphoneButton({ ...voice, muted: false, interrupted: true });
  assert.deepEqual([button.active, button.disabled, button.label], [false, false, "Turn microphone off"]); assert.match(button.title, /taken the microphone away/);
});
