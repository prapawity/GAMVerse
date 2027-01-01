import test from "node:test";
import assert from "node:assert/strict";
import { activityKeyAction, canChoosePromotion } from "./activityInput";
import { kartIntent } from "./kartInput";

test("kart steering, throttle and drift combine without doubling arrows or fighting the brake", () => {
  assert.deepEqual(kartIntent(new Set(["KeyW", "ArrowUp", "KeyA", "Space"])), { throttle: 1, steer: -1, drift: true });
  assert.deepEqual(kartIntent(new Set(["KeyS", "ArrowLeft", "KeyD"])), { throttle: -1, steer: 0, drift: false });
  assert.deepEqual(kartIntent(new Set()), { throttle: 0, steer: 0, drift: false });
});

test("promotion choice appears only for a selected pawn with a legal final rank move", () => {
  const fen = "7k/P7/8/8/8/8/8/7K w - - 0 1";
  assert.equal(canChoosePromotion(fen, [{ from: "a7", to: "a8" }], "a7"), true);
  assert.equal(canChoosePromotion(fen, [], "a7"), false);
  assert.equal(canChoosePromotion(fen, [{ from: "h1", to: "h2" }], "h1"), false);
  assert.equal(canChoosePromotion(fen, [{ from: "a7", to: "a8" }], null), false);
});
test("basketball claims shot and pass keys only during direct world play", () => {
  assert.equal(activityKeyAction("Space", "basketball", true, true, false, true), "charge");
  assert.equal(activityKeyAction("Space", "basketball", false, true, false, false), "block");
  assert.equal(activityKeyAction("KeyF", "basketball", true, true, false, true), "pass");
  assert.equal(activityKeyAction("KeyF", "basketball", true, true, false, false), null);
  assert.equal(activityKeyAction("Space", "chess", true, true), null);
  assert.equal(activityKeyAction("Space", undefined, true, true), null);
  assert.equal(activityKeyAction("Space", "basketball", true, false), null);
  assert.equal(activityKeyAction("Space", "basketball", true, true, true), null);
});
test("tennis hits and smashes only while playing with world focus", () => {
  assert.equal(activityKeyAction("Space", "tennis", false, true), "hit");
  assert.equal(activityKeyAction("KeyF", "tennis", false, true), "smash");
  assert.equal(activityKeyAction("Space", "tennis", true, true, true), null);
  assert.equal(activityKeyAction("KeyF", "tennis", true, false), null);
  assert.equal(activityKeyAction("KeyF", undefined, true, true), null);
});
test("badminton hits and smashes only while playing with world focus", () => {
  assert.equal(activityKeyAction("Space", "badminton", false, true), "hit");
  assert.equal(activityKeyAction("KeyF", "badminton", false, true), "smash");
  assert.equal(activityKeyAction("Space", "badminton", true, true, true), null);
  assert.equal(activityKeyAction("KeyF", "badminton", true, false), null);
  assert.equal(activityKeyAction("KeyF", undefined, true, true), null);
});
test("join key is reserved only with an activity prompt or participation", () => {
  assert.equal(activityKeyAction("KeyE", undefined, true, true), "interact");
  assert.equal(activityKeyAction("KeyE", undefined, false, true), null);
  assert.equal(activityKeyAction("KeyE", "race", false, true), "interact");
});
test("table tennis claims a single stroke only while the court is focused", () => {
  assert.equal(activityKeyAction("Space", "pingpong", false, true), "hit");
  assert.equal(activityKeyAction("KeyF", "pingpong", false, true), "smash");
  assert.equal(activityKeyAction("Space", "pingpong", true, true, true), null);
  assert.equal(activityKeyAction("Space", "pingpong", true, false), null);
});
test("football reserves Space and F without leaking jumps or focus commands", () => {
  assert.equal(activityKeyAction("Space", "football", false, true, false, true), "shoot");
  assert.equal(activityKeyAction("KeyF", "football", false, true, false, true), "pass");
  assert.equal(activityKeyAction("KeyE", "football", false, true), "interact");
  assert.equal(activityKeyAction("Space", "football", false, true), "reserve");
  assert.equal(activityKeyAction("Space", "football", false, true, true, true), "reserve");
  assert.equal(activityKeyAction("KeyF", "football", false, false, false, true), null);
});
