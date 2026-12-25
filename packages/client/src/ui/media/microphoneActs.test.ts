import assert from "node:assert/strict";
import test from "node:test";
import { microphoneActs } from "./microphoneActs";
import { NO_MICROPHONE_FACTS, type MicrophoneFacts } from "./microphoneCare";
import type { MicrophoneAct } from "./microphoneNotice";

async function press(act: MicrophoneAct, part: Partial<MicrophoneFacts> = {}, works = true): Promise<string[]> {
  const log: string[] = [], care = { facts: () => ({ ...NO_MICROPHONE_FACTS, ...part }), pressedOff: () => { log.push("stays off"); }, endOffer: () => { log.push("offer ends"); } };
  microphoneActs(care, { turn: on => { log.push(on ? "on" : "off"); }, use: async id => { log.push(`use ${id}`); if (!works) throw new Error("gone"); }, openSettings: () => { log.push("settings"); } })(act);
  for (let turn = 0; turn < 10; turn++) await Promise.resolve();
  return log;
}
const found = { id: "usb", name: "USB" };

test("only the two presses that say so switch the microphone on", async () => {
  assert.deepEqual(await press("turnOn"), ["on"]);
  assert.deepEqual(await press("turnOnWith", { found }), ["use usb", "offer ends", "on"]);
  assert.deepEqual(await press("use", { found }), ["use usb", "offer ends"]);
  assert.deepEqual(await press("choose"), ["settings"]);
  assert.deepEqual(await press("keepOther", { found }), ["offer ends"]);
  assert.deepEqual(await press("keepOther", { found, stopped: "gone" }), ["offer ends", "stays off", "off"]);
});

test("a microphone that cannot be used is not switched on; the settings open", async () => {
  assert.deepEqual(await press("turnOnWith", { found }, false), ["use usb", "settings", "offer ends"]);
  assert.deepEqual(await press("turnOnWith"), []);
});

test("leaving it off also switches off a microphone that the computer would give back, or that is still opening", async () => {
  assert.deepEqual(await press("leaveOff", { on: true, interrupted: true }), ["stays off", "off"]);
  assert.deepEqual(await press("leaveOff", { offInNewGroup: true }), ["stays off", "off"]);
});
