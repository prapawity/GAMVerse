import assert from "node:assert/strict";
import test from "node:test";
import { propAnimationFrame, propAnimationPhase, propAnimationTick, PROP_ANIMATION_FRAME_COUNT, screenFrameLines, steamPuffs, swayRowOffsets, STEAM_HEADROOM_PX } from "./pixelSpriteAnimation.ts";

test("sway keeps the base still and moves the crown", () => {
  const quarter = swayRowOffsets(PROP_ANIMATION_FRAME_COUNT / 4, 40);
  assert.equal(quarter[39], 0, "ground row never moves");
  assert.ok(Math.abs(quarter[0]!) >= 1, "top row moves");
  assert.ok(swayRowOffsets(0, 40).every(offset => offset === 0), "rest frame is the original sprite");
});

test("props get stable, different phases and frames stay in range", () => {
  assert.equal(propAnimationPhase("tree-1"), propAnimationPhase("tree-1"));
  assert.notEqual(propAnimationPhase("tree-1"), propAnimationPhase("tree-2"));
  for (const tick of [0, 5, 1000]) { const frame = propAnimationFrame(tick, 0.7); assert.ok(frame >= 0 && frame < PROP_ANIMATION_FRAME_COUNT); }
  assert.equal(propAnimationTick(0), 0);
  assert.equal(propAnimationTick(1000), 6, "six ticks per second");
});

test("steam stays inside its headroom and screen lines stay inside the screen", () => {
  for (let frame = 0; frame < PROP_ANIMATION_FRAME_COUNT; frame += 1) {
    for (const [, y, size] of steamPuffs(frame, 5)) assert.ok(y >= 0 && y + size <= STEAM_HEADROOM_PX);
    const rect = { x: 0, y: 0, w: 20, h: 9 };
    for (const line of screenFrameLines(frame, rect)) assert.ok(line.x >= 0 && line.x + line.w <= rect.w && line.y < rect.h);
  }
});
