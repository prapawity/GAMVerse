import assert from "node:assert/strict";
import test from "node:test";
import { PlayerState } from "@gammyverse/shared";
import { SignalClock } from "../../world/people/signalClock";
import { playerSnapshot } from "./playerSnapshot";
test("snapshots carry hand things and server signal identity, withholding gesture timing until the clock is known", () => {
  const player = new PlayerState(), clock = new SignalClock();
  Object.assign(player, { username: "alice", displayName: "Alice", hasDetailedPosition: true, x: 2, z: 3, rotation: 0, markerX: 8, markerZ: 9, markerRotation: 0, gestureId: "wave", gestureStartedAtMs: 5000, handThingId: "coffee" });
  const before = playerSnapshot(player, true, clock)!;
  assert.equal(before.handThingId, "coffee");
  assert.equal(before.gestureId, "wave");
  assert.equal(before.gestureStartedAtMs, 5000);
  assert.equal(before.gestureLocalStartedAtMs, undefined);
  clock.receive(6000, 100);
  assert.equal(playerSnapshot(player, true, clock)?.gestureLocalStartedAtMs, -900);
  player.hasDetailedPosition = false;
  const coarse = playerSnapshot(player, false, clock)!;
  assert.equal(coarse.x, 8); assert.equal(coarse.gestureId, "wave"); assert.equal(coarse.handThingId, "coffee");
  player.markerX = NaN;
  assert.equal(playerSnapshot(player, false, clock), null);
});

test("a delayed time sample cannot freeze a new wave or move an earlier one backwards", () => {
  let receivedAtMs = 1_600;
  const clock = new SignalClock(() => receivedAtMs);
  const player = new PlayerState();
  Object.assign(player, { username: "alice", displayName: "Alice", markerX: 2, markerZ: 3, markerRotation: 0, gestureId: "wave", gestureStartedAtMs: 11_500 });
  clock.receive(10_000, 1_550);
  const readStart = () => playerSnapshot(player, false, clock)?.gestureLocalStartedAtMs;
  // The browser already sees the gesture, so it cannot start at 3,050 ms.
  assert.equal(readStart(), 1_600);
  receivedAtMs = 2_100;
  clock.receive(11_700, receivedAtMs);
  assert.equal(readStart(), 1_600);
  player.gestureStartedAtMs = 11_800;
  assert.equal(readStart(), 1_900, "the next action uses the improved sample too");
  clock.receive(12_000, 2_050);
  assert.equal(readStart(), 1_850, "a faster sample can still refine the offset");
});
