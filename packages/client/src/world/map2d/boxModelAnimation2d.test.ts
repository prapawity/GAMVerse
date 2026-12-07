import test from "node:test";
import assert from "node:assert/strict";
import { VOXEL_ANIM } from "@gammyverse/shared";
import { animatedBoxParts, blinkOn, steamState, swayOffsetArtPx } from "./boxModelAnimation2d";
import type { Box } from "../../assets/boxModels/boxModelTypes";

test("a voxel model splits into still and moving parts by animation channel", () => {
  const boxes: Box[] = [[0, 0, 0, 1, 1, 1, "#7a4c30"], [0, 1, 0, 1, 1, 1, "#4aa84d", VOXEL_ANIM.sway], [0, 2, 0, 0.1, 0.1, 0.1, "#4fc3e8", VOXEL_ANIM.glow], [0, 2, 0, 0.1, 0.1, 0.1, "#fff", VOXEL_ANIM.steam]];
  const parts = animatedBoxParts("test-tree", boxes)!;
  assert.equal(parts.sway.length, 1);
  assert.equal(parts.steam.length, 1);
  assert.equal(parts.still.length, 2, "glowing parts still draw in place");
  assert.equal(parts.glow.length, 1);
  assert.equal(animatedBoxParts("test-plain", [[0, 0, 0, 1, 1, 1, "#000"]]), null);
});

test("leaves lean both ways, lights blink and steam rises then fades over the loop", () => {
  const sway = Array.from({ length: 12 }, (_, tick) => swayOffsetArtPx(tick, 0));
  assert.ok(sway.includes(1) && sway.includes(-1));
  assert.notEqual(blinkOn(0, 0), blinkOn(6, 0));
  assert.ok(steamState(10, 0).riseM > steamState(1, 0).riseM && steamState(10, 0).alpha < steamState(1, 0).alpha);
});

test("trees and plants stand still: no voxel prop carries sway", async () => {
  const { boxModelBoxes } = await import("../../assets/boxModels/boxModels");
  for (const asset of ["vx-tree-palm-green", "vx-potted-ficus-white", "vx-tree-bush-green"]) {
    const boxes = boxModelBoxes(asset);
    assert.ok(boxes?.length, asset);
    assert.ok(!boxes!.some((box) => box[7] === VOXEL_ANIM.sway), asset);
  }
});
