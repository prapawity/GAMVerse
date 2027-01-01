import test from "node:test";
import assert from "node:assert/strict";
import {
  createGolfBall,
  golfPutt,
  golfSuggestedPower,
  golfMoving,
  stepGolf,
  GOLF_CUP,
  GOLF_TEE_Z_M,
} from "./golf.js";

test("putting requires a stopped nearby ball and rejects invalid power", () => {
  const ball = createGolfBall(0),
    person = { x: 0, z: GOLF_TEE_Z_M };
  assert.equal(golfPutt(ball, { x: 5, z: 5 }, 0, 0.5, 100), false);
  for (const power of [-1, 2, NaN])
    assert.equal(golfPutt(ball, person, 0, power, 100), false);
  assert.ok(golfPutt(ball, person, 0, 0.5, 100));
  assert.equal(ball.strokes, 1);
  assert.equal(golfPutt(ball, person, 0, 0.5, 200), false);
});
test("suggested straight putt rolls to cup and counts the stroke once", () => {
  const ball = createGolfBall(0),
    golf = { balls: { a: ball } };
  assert.ok(
    golfPutt(
      ball,
      { x: 0, z: GOLF_TEE_Z_M },
      0,
      golfSuggestedPower(GOLF_TEE_Z_M - GOLF_CUP.z),
      100,
    ),
  );
  for (let t = 150; t < 15000 && !ball.holed; t += 50) stepGolf(golf, t);
  assert.ok(ball.holed);
  assert.equal(ball.strokes, 1);
  assert.equal(golfMoving(ball), false);
  assert.equal(golfPutt(ball, { x: 0, z: GOLF_CUP.z }, 0, 0.5, 16000), false);
});
test("rails reflect rolling balls and independent players never change each other strokes", () => {
  const a = createGolfBall(0),
    b = createGolfBall(0),
    golf = { balls: { a, b } };
  golfPutt(a, { x: 0, z: GOLF_TEE_Z_M }, Math.PI / 2, 1, 100);
  for (let t = 150; t < 8000; t += 50) stepGolf(golf, t);
  assert.ok(Math.abs(a.position.x) < 3);
  assert.equal(golfMoving(a), false);
  assert.equal(b.strokes, 0);
});
