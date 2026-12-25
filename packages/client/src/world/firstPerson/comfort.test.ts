import assert from "node:assert/strict";
import test from "node:test";
import { DRAG_TURN_RAD_PER_PX, easeEyeLevel, easeKeyTurn, easeTurnTo, KEY_TURN_RAD_PER_S, VIEW_GLIDE_S } from "./comfort";
import { FPP_FOV_DEG } from "../camera/constants";
import { sideStep, turnDirection } from "./turning";

const FRAME_S = 1 / 60, keys = (...codes: string[]) => new Set(codes);
const over = (seconds: number, step: () => void) => { for (let i = 0; i < Math.round(seconds / FRAME_S); i += 1) step(); };

test("nothing in the view through one's own eyes is fast", () => {
  assert.ok(KEY_TURN_RAD_PER_S <= Math.PI / 2, "a quarter turn with the keys takes at least a second");
  assert.ok(DRAG_TURN_RAD_PER_PX * 100 < Math.PI / 6, "100 pixels turn less than 30 degrees");
  assert.ok(VIEW_GLIDE_S >= 0.3 && VIEW_GLIDE_S <= 0.8);
  assert.ok(FPP_FOV_DEG <= 65);
});

test("a turn with the keys gets going and rests again softly, and at once with less motion", () => {
  let speed = 0;
  speed = easeKeyTurn(speed, 1, FRAME_S);
  assert.ok(speed > 0 && speed < KEY_TURN_RAD_PER_S / 2, "no jolt in the first frame");
  over(1, () => { speed = easeKeyTurn(speed, 1, FRAME_S); });
  assert.ok(Math.abs(speed - KEY_TURN_RAD_PER_S) < 0.01);
  over(1.5, () => { speed = easeKeyTurn(speed, 0, FRAME_S); });
  assert.equal(speed, 0);
  assert.equal(easeKeyTurn(0, -1, FRAME_S, true), -KEY_TURN_RAD_PER_S);
});

test("stairs lift the eyes softly, a new place is there at once", () => {
  assert.equal(easeEyeLevel(null, 1.3, FRAME_S), 1.3);
  assert.equal(easeEyeLevel(1.3, 4.3, FRAME_S), 4.3);
  let level = 1.3;
  const first = easeEyeLevel(level, 1.55, FRAME_S);
  assert.ok(first - level < 0.05, "one step of the stairs is no jolt");
  over(0.7, () => { level = easeEyeLevel(level, 1.55, FRAME_S); });
  assert.ok(Math.abs(level - 1.55) < 0.005);
});

test("the look turns to the table the short way round", () => {
  let yaw = 3, done = false, steps = 0;
  while (!done && steps < 600) { ({ yawRad: yaw, done } = easeTurnTo(yaw, -3, FRAME_S)); steps += 1; }
  assert.ok(done && steps > 10 && steps < 90, `${steps} frames`);
  assert.ok(yaw > 3, "over the back, not all the way round");
  assert.ok(Math.abs(Math.cos(yaw) - Math.cos(-3)) < 1e-6);
  assert.deepEqual(easeTurnTo(0, 1, FRAME_S, true), { yawRad: 1, done: true });
});

test("arrows turn, A and D step aside, and in a vehicle both steer", () => {
  assert.equal(turnDirection(keys("ArrowLeft")), -1);
  assert.equal(turnDirection(keys("ArrowRight", "KeyW")), 1);
  assert.equal(turnDirection(keys("ArrowLeft", "ArrowRight")), 0);
  assert.equal(turnDirection(keys("KeyA")), 0);
  assert.equal(turnDirection(keys("KeyA"), true), -1);
  assert.equal(sideStep(keys("KeyA")), -1);
  assert.equal(sideStep(keys("KeyD")), 1);
  assert.equal(sideStep(keys("ArrowLeft")), 0);
  assert.equal(sideStep(keys("KeyD"), true), 0);
});
