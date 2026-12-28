import assert from "node:assert/strict";
import test from "node:test";
import { miniMapHeadingDeg, miniMapLocalView } from "./miniMapGeometry";

test("local map keeps player centered while moving and at map edges", () => {
  for (const own of [{ x: 15, z: -30 }, { x: -500, z: 500 }]) {
    const view = miniMapLocalView(own);
    assert.equal(view.x + view.width / 2, own.x);
    assert.equal(view.z + view.depth / 2, own.z);
    assert.equal(view.width, view.depth);
    assert.ok(view.width <= 100, "show local area instead of entire campus");
  }
});

test("north-up arrow matches server atan2(x,z) facing for all cardinal directions", () => {
  const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} ~= ${expected}`);
  for (const { x, z } of [{x:0,z:-1},{x:1,z:0},{x:0,z:1},{x:-1,z:0}]) {
    const rotation = Math.atan2(x, z), angle = miniMapHeadingDeg(rotation) * Math.PI / 180;
    near(Math.sin(angle), x);
    near(-Math.cos(angle), z);
  }
});

test("turning in place changes heading without shifting the local view", () => {
  const own = { x: 2, z: 8 };
  assert.deepEqual(miniMapLocalView(own), miniMapLocalView({ ...own }));
  assert.notEqual(miniMapHeadingDeg(0), miniMapHeadingDeg(Math.PI));
});
test("camera-relative minimap rotates compass with camera and keeps a followed avatar pointing up", () => {
 for(const yaw of [0, Math.PI/2, Math.PI, -Math.PI/2]) {
  const rotation = yaw + Math.PI;
  const arrow = miniMapHeadingDeg(rotation, yaw);
  assert.ok(Math.abs(Math.sin(arrow*Math.PI/180)) < 1e-10);
  assert.ok(Math.cos(arrow*Math.PI/180) > .999);
 }
 assert.equal(miniMapHeadingDeg(0, Math.PI/2), 270);
});
