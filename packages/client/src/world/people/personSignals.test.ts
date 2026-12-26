import assert from "node:assert/strict";
import test from "node:test";
import { gestureOf } from "@gammyverse/shared";
import { SignalClock } from "./signalClock";
import { PersonSignalFrames, personSignals } from "./personSignals";
test("server time places late arrivals at the current gesture moment without the browser wall clock", () => {
  const clock = new SignalClock(), serverStart = 1_800_000_000_000;
  assert.equal(clock.localStart(serverStart), undefined);
  clock.receive(serverStart + 1500, 200);
  assert.equal(clock.localStart(serverStart), -1300);
  assert.equal(personSignals({ gestureId: "wave", gestureLocalStartedAtMs: clock.localStart(serverStart) }, 200).gesture?.elapsedS, 1.5);
  assert.equal(personSignals({ gestureId: "wave" }, 200).gesture, undefined);
});
test("same gesture starts again only with a new timestamp, held things survive walking and clear independently", () => {
  const player = { gestureId: "wave", gestureLocalStartedAtMs: 100, handThingId: "coffee" };
  assert.equal(personSignals(player, 1100).gesture?.elapsedS, 1);
  assert.equal(personSignals({ ...player, gestureLocalStartedAtMs: 1000 }, 1100).gesture?.elapsedS, 0.1);
  assert.equal(personSignals({ handThingId: "coffee" }, 1100).thing, "coffee");
  assert.equal(personSignals({ ...player, handThingId: "" }, 1100).thing, undefined);
});
test("expired one-shot gestures repaint to rest, looping gestures keep their time and empty offices take the fast path", () => {
  const frames = new PersonSignalFrames<{ gestureId?: string; gestureLocalStartedAtMs?: number; handThingId?: string }>();
  const still = new Map([["alice", {}]]);
  assert.equal(frames.frame(still, 500), still);
  const wave = gestureOf("wave")!;
  assert.notEqual(wave.lasts, "loop");
  const raw = new Map([["alice", { gestureId: "wave", gestureLocalStartedAtMs: 100 }]]);
  assert.equal(frames.frame(raw, 200).get("alice")?.gesture?.id, "wave");
  assert.equal(frames.frame(raw, 100 + Number(wave.lasts) * 1000), raw);
  assert.equal(frames.frame(raw, 10000), raw);
  assert.equal("gesture" in raw.get("alice")!, false);
  const loop = { gestureId: "read", gestureLocalStartedAtMs: 100 };
  assert.equal(personSignals(loop, 100000).gesture?.elapsedS, 99.9);
});

test("2D keeps active playback on its sprite schedule and repaints once when a finite gesture ends", async () => {
  const { Map2dPlayerFrames } = await import("../map2d/map2dPlayerFrames");
  const signals = new PersonSignalFrames<{ x: number; z: number; rotation: number; username: string; displayName: string; gestureId: string; gestureLocalStartedAtMs: number }>(), drawn = new Map2dPlayerFrames();
  const raw = new Map([["alice", { x: 0, z: 0, rotation: 0, username: "alice", displayName: "Alice", gestureId: "wave", gestureLocalStartedAtMs: 100 }]]);
  assert.equal(drawn.update(signals.frame(raw, 100), "alice", 0.05), true);
  assert.equal(drawn.update(signals.frame(raw, 200), "alice", 0.05), false, "markMoving schedules the active sprite separately");
  assert.equal(drawn.players.get("alice")?.gesture?.elapsedS, 0.1);
  assert.equal(drawn.update(signals.frame(raw, 10000), "alice", 0.05), true);
  assert.equal(drawn.players.get("alice")?.gesture, undefined);
  assert.equal(drawn.update(signals.frame(raw, 11000), "alice", 0.05), false);
});

test("reduced motion holds the shared representative gesture pose in both views, while real time still expires it", () => {
  const clip = gestureOf("wave")!, player = { gestureId: "wave", gestureLocalStartedAtMs: 100 };
  const early = personSignals(player, 200, true), late = personSignals(player, 700, true);
  assert.deepEqual(early, late);
  assert.equal(early.gestureStill, true);
  assert.notDeepEqual(personSignals(player, 200), personSignals(player, 700));
  assert.equal(personSignals(player, 100 + Number(clip.lasts) * 1000, true).gesture, undefined);
  const frames = new PersonSignalFrames<typeof player>(), raw = new Map([["alice", player]]);
  assert.deepEqual(frames.frame(raw, 200, true).get("alice")?.gesture, early.gesture);
});
test("equipped toys temporarily hide selected and implied hand items and gestures without clearing server choices", () => {
  const player = { weaponId: "blaster-a", handThingId: "coffee", gestureId: "drink", gestureLocalStartedAtMs: 100 };
  assert.deepEqual(personSignals(player, 300), {});
  assert.equal(personSignals({ ...player, weaponId: "" }, 300).thing, "coffee");
  assert.deepEqual(personSignals({ weaponId: "blaster-a", gestureId: "drink", gestureLocalStartedAtMs: 100 }, 300), {});
});
