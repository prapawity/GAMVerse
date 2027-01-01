import test from "node:test";
import assert from "node:assert/strict";
import { basketballPose } from "./basketballPose";
import * as THREE from "three";
import type { ActivitySnapshot } from "@gammyverse/shared";
import { BasketballAvatars, basketballActionFor } from "./BasketballAvatars";

const game = (basketball: object): ActivitySnapshot => ({ kind: "basketball", phase: "playing", propId: "court", startedAtMs: 0,
  players: [{ sessionId: "a", name: "A", score: 0 }], basketball } as ActivitySnapshot);

test("shots and blocks lift the body then land on the shared action clock", () => {
  for (const kind of ["shoot", "block"] as const) {
    const initial = basketballPose({ kind, startedAtMs: 1000 }, 1000);
    const air = basketballPose({ kind, startedAtMs: 1000 }, 1250);
    const landed = basketballPose({ kind, startedAtMs: 1000 }, 1800);
    assert.equal(initial.jumpM, 0);
    assert.ok(air.jumpM > 0.25);
    assert.ok(air.armRightRad < -2);
    assert.equal(landed.jumpM, 0);
    assert.equal(landed.weight, 0);
  }
});

test("stale actions release the player back to dribbling and charging takes priority", () => {
  const state = { ball: { ownerSessionId: "a" }, actions: { a: { kind: "steal", startedAtMs: 0 } } };
  assert.equal(basketballActionFor([game({ ...state, ball: { ownerSessionId: "b" } })], "a", 100)?.kind, "steal");
  assert.equal(basketballActionFor([game(state)], "a", 600)?.kind, "dribble");
  assert.equal(basketballActionFor([game({ ...state, chargingSessionId: "a", chargeStartedAtMs: 10 })], "a", 100)?.kind, "charge");
});

test("catch gathers with both hands and blends into the global dribble phase", () => {
  const caught = { kind: "catch", startedAtMs: 1000 } as const;
  const gather = basketballPose(caught, 1020);
  assert.equal(gather.armLeftRad, gather.armRightRad);
  const end = basketballPose(caught, 1320), dribble = basketballPose({ kind: "dribble", startedAtMs: 0 }, 1320);
  assert.equal(end.armLeftRad, dribble.armLeftRad);
  assert.equal(end.armRightRad, dribble.armRightRad);
  assert.equal(end.bounce, dribble.bounce);
  const state = { ball: { ownerSessionId: "a" } };
  assert.equal(basketballActionFor([game(state)], "a", 1020, caught)?.kind, "catch");
  assert.equal(basketballActionFor([game({ ...state, chargingSessionId: "a", chargeStartedAtMs: 1020 })], "a", 1020, caught)?.kind, "charge");
  assert.equal(basketballActionFor([game({ ...state, actions: { a: { kind: "pass", startedAtMs: 1020 } } })], "a", 1020, caught)?.kind, "pass");
});

test("bone overrides restore once and release normal locomotion when leaving basketball", () => {
  const model = new THREE.Group(), body = new THREE.Bone();
  model.add(body); body.name = "body";
  for (const name of ["armR", "armL", "foreR", "foreL", "shinL", "shinR", "legL", "legR"]) {
    const bone = new THREE.Bone(); bone.name = name; body.add(bone);
  }
  const arm = model.getObjectByName("armR")!, poses = new BasketballAvatars();
  arm.rotation.x = 0.2;
  poses.apply(model, [game({ ball: { ownerSessionId: "a" } })], "a", 100);
  assert.ok(Math.abs(arm.rotation.x - 0.2) > 0.3);
  poses.begin(model);
  assert.ok(Math.abs(arm.rotation.x - 0.2) < 0.001);
  arm.rotation.x = 0.6;
  poses.apply(model, [], "a", 150);
  poses.begin(model);
  assert.ok(Math.abs(arm.rotation.x - 0.6) < 0.001);
});

test("dribbling palm and ball share phase, charging gathers the ball", () => {
  const low = basketballPose({ kind: "dribble", startedAtMs: 0 }, 0);
  const high = basketballPose({ kind: "dribble", startedAtMs: 0 }, 220);
  const gather = basketballPose({ kind: "charge", startedAtMs: 0 }, 1000);
  assert.ok(high.ballY_M > low.ballY_M + 0.5);
  assert.ok(high.armRightRad < low.armRightRad);
  assert.ok(gather.ballY_M > high.ballY_M);
  assert.ok(gather.crouchRad > 0);
});
