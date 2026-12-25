import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import type { CameraPose } from "../camera/cameraPose";
import { VIEW_GLIDE_S } from "./comfort";
import { ViewGlide } from "./viewGlide";

const pose = (x: number, y: number, z: number, look: [number, number, number], fov: number): CameraPose => ({ position: new Vector3(x, y, z), lookAt: new Vector3(...look), fov });
const ABOVE = pose(0, 8, 10, [0, 1, 0], 38), EYES = pose(0, 1.3, 0, [0, 1.3, -1], 60);

test("the view glides from above to the eyes and is then exactly there", () => {
  const glide = new ViewGlide(), heights: number[] = [];
  glide.start(ABOVE);
  for (let t = 0; t < VIEW_GLIDE_S - 0.02; t += 1 / 60) heights.push(glide.apply(EYES, 1 / 60).position.y);
  assert.ok(heights.every((y, i) => i === 0 || y <= heights[i - 1]!), "always downwards");
  assert.ok(heights[0]! > 7.9 && Math.max(...heights.map((y, i) => (i ? heights[i - 1]! - y : 0))) < 0.6, "no jump on the way");
  const last = glide.apply(EYES, 0.05);
  assert.equal(last, EYES);
  assert.equal(glide.active, false);
});

test("the glide follows eyes that walk on, and widens the view on the way", () => {
  const glide = new ViewGlide();
  glide.start(ABOVE);
  const half = glide.apply(pose(2, 1.3, 0, [2, 1.3, -1], 60), VIEW_GLIDE_S / 2);
  assert.ok(Math.abs(half.position.x - 1) < 1e-6);
  assert.ok(Math.abs(half.fov - 49) < 1e-6);
});

test("the look turns the short way and never tips over", () => {
  const glide = new ViewGlide(), yawOf = ({ position, lookAt }: CameraPose) => Math.atan2(-(lookAt.x - position.x), -(lookAt.z - position.z)), at = (yaw: number) => pose(0, 1, 0, [-Math.sin(yaw), 1, -Math.cos(yaw)], 60);
  glide.start(at(3));
  const middle = yawOf(glide.apply(at(-3), VIEW_GLIDE_S / 2));
  assert.ok(Math.abs(Math.abs(middle) - Math.PI) < 0.01, `over the back: ${middle}`);
});

test("nothing glides before it starts or after it was stopped", () => {
  const glide = new ViewGlide();
  assert.equal(glide.apply(EYES, 0.1), EYES);
  glide.start(ABOVE);
  glide.stop();
  assert.equal(glide.apply(EYES, 0.1), EYES);
});
