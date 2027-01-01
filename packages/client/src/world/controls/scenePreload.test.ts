import assert from "node:assert/strict";
import test from "node:test";
import { listenForScenePreload, SCENE_PRELOAD_EVENT } from "./scenePreload";

function setup(saveData = false) {
  const events = new EventTarget();
  let idle: IdleRequestCallback | null = null;
  let scheduled = 0, cancelled = 0, loads = 0;
  const host = Object.assign(events, {
    document: { hidden: false }, navigator: { connection: { saveData } },
    requestIdleCallback(callback: IdleRequestCallback) { idle = callback; return ++scheduled; },
    cancelIdleCallback() { cancelled++; idle = null; },
  });
  const stop = listenForScenePreload(host as unknown as Window, () => loads++);
  return {
    host, stop, intent: () => events.dispatchEvent(new Event(SCENE_PRELOAD_EVENT)),
    run: (budget = 50) => { const callback = idle; idle = null; callback?.({ didTimeout: false, timeRemaining: () => budget }); },
    counts: () => ({ scheduled, cancelled, loads }),
  };
}

test("2D schedules no work until 3D intent, and preload runs once with idle time", () => {
  const env = setup();
  assert.deepEqual(env.counts(), { scheduled: 0, cancelled: 0, loads: 0 });
  env.intent(); env.intent();
  assert.deepEqual(env.counts(), { scheduled: 1, cancelled: 0, loads: 0 });
  env.run(4); env.intent();
  assert.deepEqual(env.counts(), { scheduled: 1, cancelled: 0, loads: 1 });
  env.stop();
});

test("busy frames, data saving, hidden tabs and leaving the office suppress preload", () => {
  const saving = setup(true); saving.intent();
  assert.equal(saving.counts().scheduled, 0); saving.stop();
  const hidden = setup(); hidden.host.document.hidden = true; hidden.intent();
  assert.equal(hidden.counts().scheduled, 0); hidden.stop();
  const busy = setup(); busy.intent(); busy.run(0);
  assert.equal(busy.counts().loads, 0);
  busy.intent(); busy.stop(); busy.run();
  assert.deepEqual(busy.counts(), { scheduled: 2, cancelled: 1, loads: 0 });
});

test("a short idle slot can recover on a later frame without polling busy tabs forever", () => {
  const env = setup();
  env.intent(); env.run(0); env.run(2);
  assert.equal(env.counts().loads, 1);
  env.stop();
  const busy = setup();
  busy.intent();
  for (let i = 0; i < 20; i++) busy.run(0);
  assert.deepEqual(busy.counts(), { scheduled: 8, cancelled: 0, loads: 0 });
  busy.stop();
});
