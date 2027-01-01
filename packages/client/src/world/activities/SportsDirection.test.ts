import test from "node:test";
import assert from "node:assert/strict";
import { offscreenDirection } from "./SportsDirection";

test("visible sports targets stay unmarked and rear targets keep their real left/right", () => {
  assert.equal(offscreenDirection(1, 0, -2, 1, 1), undefined);
  for (const z of [-1, 0, 1]) {
    assert.ok(offscreenDirection(-3, 0, z, 1, 1)!.left < 0.5);
    assert.ok(offscreenDirection(3, 0, z, 1, 1)!.left > 0.5);
  }
  assert.equal(offscreenDirection(0, 0, 1, 1, 1)!.angle, Math.PI);
});

test("high and low shuttle cues stay clear of the scoreboard and hands in portrait and landscape", () => {
  for (const aspect of [0.46, 1.78]) {
    const up = offscreenDirection(0, 5, -1, 1, aspect)!;
    const down = offscreenDirection(0, -5, -1, 1, aspect)!;
    assert.ok(up.top >= 0.25 && up.top < 0.5);
    assert.ok(down.top > 0.5 && down.top <= 0.75);
  }
});
