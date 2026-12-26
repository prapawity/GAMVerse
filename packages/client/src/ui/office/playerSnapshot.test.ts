import assert from "node:assert/strict";
import test from "node:test";
import { PlayerState } from "@gammyverse/shared";
import { SignalClock } from "../../world/people/signalClock";
import { playerSnapshot, playerSnapshots } from "./playerSnapshot";
test("confirmed chair state survives full and coarse snapshots, incomplete positions are discarded", () => {
  const player = new PlayerState();
  const clock = new SignalClock();
  player.username = "alice";
  player.displayName = "Alice";
  player.rollingChair = true;
  player.rotation = 0;
  player.markerRotation = 0;
  player.markerZ = 0;
  player.hasDetailedPosition = true;
  player.x = 2;
  player.z = 3;
  assert.equal(playerSnapshot(player, false, clock)?.rollingChair, true);
  assert.equal(playerSnapshot(player, true, clock)?.x, 2);
  player.hasDetailedPosition = false;
  player.markerX = 8;
  assert.equal(playerSnapshot(player, true, clock)?.x, 8);
  assert.equal(playerSnapshot(player, true, clock)?.rollingChair, true);
  player.markerX = NaN;
  assert.equal(playerSnapshot(player, true, clock), null);
});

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

test("one schema update keeps chair and signals while gating nearby metadata and dropping incomplete players", () => {
  const local = new PlayerState(), other = new PlayerState(), incomplete = new PlayerState();
  for (const player of [local, other, incomplete]) {
    Object.assign(player, { markerX: 2, markerZ: 3, markerRotation: 0 });
  }
  Object.assign(local, { username: "alice", displayName: "Alice", rollingChair: true, lastMoveSeq: 19 });
  Object.assign(other, { username: "bob", displayName: "Bob", gestureId: "wave", handThingId: "coffee", presence: "online" });
  Object.assign(incomplete, { username: "carol", displayName: "Carol", markerX: NaN });
  const players = new Map([["self", local], ["other", other], ["broken", incomplete]]);
  const nearby = new Set(["self", "other"]), clock = new SignalClock();
  const snapshot = playerSnapshots(players, "self", nearby, clock);
  assert.deepEqual([...snapshot.keys()], ["self", "other"]);
  assert.equal(snapshot.get("self")?.rollingChair, true);
  assert.equal(snapshot.get("self")?.lastMoveSeq, 19);
  assert.equal(snapshot.get("self")?.nearby, false);
  assert.equal(snapshot.get("other")?.nearby, true);
  assert.equal(snapshot.get("other")?.gestureId, "wave");
  assert.equal(snapshot.get("other")?.handThingId, "coffee");
  assert.equal(playerSnapshots(players, null, nearby, clock).get("other")?.nearby, false);
  assert.equal(playerSnapshots(players, "missing", nearby, clock).get("other")?.nearby, false);
});
