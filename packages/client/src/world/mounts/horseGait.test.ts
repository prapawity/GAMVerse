import assert from "node:assert/strict";
import test from "node:test";
import { assembled, placeJoints } from "@gammyverse/shared";
import { HORSE_GRID_UNITS_PER_M, HORSE_HIP_M, HORSE_LOWER_LEG_M, HORSE_SKELETON, HORSE_UPPER_LEG_M, horseParts } from "./horseFigure";
import { advanceHorseStride, horseBounceM, horseLegPose, horsePose, horseRiderPose } from "./horseGait";
import { map2dRestingPlayers } from "../map2d/map2dRestingPlayers";
import { advanceMap2dAvatarVisual, createMap2dAvatarVisual } from "../map2d/map2dAvatarVisual";
test("authored horse has one independently articulated part per bone and reusable detailed geometry", () => {
  const parts = horseParts();
  assert.equal(parts, horseParts());
  assert.deepEqual(parts.map(part => part.joint), Object.keys(HORSE_SKELETON));
  assert.ok(parts.every(part => part.grid.cells.some(Boolean)));
  const colours = new Set(parts.flatMap(part => [...part.grid.cells].filter(Boolean)));
  assert.ok(colours.size >= 12, "coat, mane, eyes, blaze, tack, brass and blanket remain detailed");
  const rest = horsePose(0, false), figure = assembled(parts, placeJoints(HORSE_SKELETON, name => rest[name]));
  assert.ok(figure.grid.ny / HORSE_GRID_UNITS_PER_M > 2);
});
test("stance hooves remain grounded while front knees and rear hocks fold differently", () => {
  for (let phase = 0; phase < 1; phase += .05) for (const rear of [false, true]) {
    const bounce = horseBounceM(phase), leg = horseLegPose(phase, bounce, rear);
    const footY = HORSE_HIP_M + bounce - HORSE_UPPER_LEG_M * Math.cos(leg.hip) - HORSE_LOWER_LEG_M * Math.cos(leg.hip + leg.knee);
    assert.ok(Math.abs(footY - leg.footY) < .003, `IK ground contact phase=${phase}`);
    if (phase < .6) assert.equal(leg.footY, .08);
    else assert.ok(leg.footY >= .08);
    assert.ok(rear ? leg.knee < 0 : leg.knee > 0);
  }
});
test("horse stride depends on traveled distance with a bounded teleport catchup and no idle cycling", () => {
  assert.equal(advanceHorseStride(.2, 0, .1), .2);
  assert.ok(Math.abs(advanceHorseStride(0, .42, .1) - .1) < 1e-12);
  assert.ok(Math.abs(advanceHorseStride(0, 100, .1) - .3) < 1e-12);
  assert.equal(advanceHorseStride(.2, -1, .1), .2);
  const riding = createMap2dAvatarVisual(undefined, true);
  advanceMap2dAvatarVisual(riding, { previousX: 0, previousZ: 0, x: .42, z: 0, deltaS: .1, ridingHorse: true, manualMoving: false });
  assert.equal(riding.motion, "riding");
  assert.ok(Math.abs(riding.stridePhaseRad - Math.PI * .2) < 1e-12);
});
test("2D rider sits above the saddle, dismount has no leftover elevation, and authored pose straddles horse", () => {
  const player = { x: 2, z: 3, rotation: 0, username: "a", displayName: "A", ridingHorse: true, renderElevationM: undefined as number | undefined, visual: { motion: "riding" as const, stridePhaseRad: Math.PI } };
  const source = new Map([["a", player]]), mounted = map2dRestingPlayers(source, []);
  assert.equal(mounted.get("a")?.renderElevationM, 1.45);
  assert.equal(source.get("a")?.renderElevationM, undefined);
  player.ridingHorse = false;
  assert.equal(map2dRestingPlayers(source, []), source);
  const pose = horseRiderPose(.2);
  assert.ok(pose.legL!.turn![2] < 0 && pose.legR!.turn![2] > 0);
});
