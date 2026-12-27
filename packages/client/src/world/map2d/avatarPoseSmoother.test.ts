import assert from "node:assert/strict";
import test from "node:test";
import { smoothAvatarPose, isPoseSettled } from "./avatarPoseSmoother";
const EPSILON = 1e-8;
const DELTA_S = 1 / 60;
const CONVERGENCE_FRAMES = 300;
test("shared avatar pose smoother converges position and shortest yaw", () => {
  let pose = { x: 0, z: 0, rotation: Math.PI - 0.1 };
  const target = { x: 8, z: 6, rotation: -Math.PI + 0.1 };
  assert.equal(isPoseSettled(pose, target), false);
  for (let frame = 0; frame < CONVERGENCE_FRAMES; frame++)
    pose = smoothAvatarPose(pose, target, DELTA_S, false);
  assert.equal(isPoseSettled(pose, target), true);
  assert.ok(Math.abs(pose.x - target.x) < EPSILON);
});

test("a released local avatar finishes toward the endpoint without snapping, while yaw and remote poses keep their easing", () => {
  for (const sign of [-1, 1]) {
    const from = { x: 1, z: 2, rotation: 0 }, target = { x: 1 + sign * 0.2, z: 2 + sign * 0.1, rotation: 1, manualMoving: false };
    let own = smoothAvatarPose(from, target, DELTA_S, true);
    assert.ok((own.x - from.x) * sign > 0 && (target.x - own.x) * sign > 0);
    assert.ok(own.rotation > 0 && own.rotation < 1);
    const other = smoothAvatarPose(from, target, DELTA_S, false);
    assert.ok((own.x - from.x) * sign > (other.x - from.x) * sign);
    for (let frame = 0; frame < 17; frame++) own = smoothAvatarPose(own, target, DELTA_S, true);
    assert.ok(Math.hypot(own.x - target.x, own.z - target.z) < 0.001, "translation finishes before the bounded stop metadata expires");
  }
});


test("a final stop ACK ahead by two ticks does not move nearly half a metre in one frame", () => {
  const from = { x: 0, z: 0, rotation: 0 };
  const target = { x: 0.63, z: 0, rotation: 0, manualMoving: false };
  const next = smoothAvatarPose(from, target, DELTA_S, true);
  assert.ok(next.x > 0 && next.x < 0.41);
  let final = next;
  for (let frame = 1; frame < 18; frame++) final = smoothAvatarPose(final, target, DELTA_S, true);
  assert.equal(isPoseSettled(final, target), true, "still settled within the 300ms stop window");
});


test("high-frame-rate stop corrections ease gently, while low-frame-rate corrections settle before idle metadata expires", () => {
  const target = { x: 0.63, z: 0, rotation: 0, manualMoving: false };
  const first = smoothAvatarPose({ x: 0, z: 0, rotation: 0 }, target, 1 / 60, true);
  assert.ok(first.x < 0.26, "high-FPS release must not jump 40cm in one frame");
  let slow = smoothAvatarPose({ x: 0, z: 0, rotation: 0 }, target, 0.05, true);
  slow = smoothAvatarPose(slow, target, 0.05, true);
  assert.ok(Math.abs(target.x - slow.x) < 0.0015, "two capped low-FPS frames leave no walking tail");
});
