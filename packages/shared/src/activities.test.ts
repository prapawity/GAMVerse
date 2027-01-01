import test from "node:test";
import assert from "node:assert/strict";
import { activityLocalPosition, isValidActivityCommand } from "./activities.js";
import { basketballAction, basketballTargetChargeMs, createBasketballState, stepBasketball } from "./basketball.js";
test("casual basketball has a readable charge window and accepts a late release", () => {
  assert.equal(basketballTargetChargeMs(1), undefined);
  assert.equal(basketballTargetChargeMs(NaN), undefined);
  assert.ok(basketballTargetChargeMs(2)! >= 500);
  const state = createBasketballState(10_000);
  const actor = { sessionId: "a", team: "blue" as const, x: 0, z: -5 };
  state.ball.position.z = actor.z;
  const idealMs = basketballTargetChargeMs(5)!;
  assert.ok(idealMs >= 800);
  basketballAction(state, actor, [actor], { propId: "g", action: "pickup" }, 10_000);
  basketballAction(state, actor, [actor], { propId: "g", action: "charge" }, 10_000);
  basketballAction(state, actor, [actor], { propId: "g", action: "release", yawRad: 0, elevationRad: Math.PI / 3 }, 10_000 + idealMs + 210);
  for (let i = 1; i < 200; i++) stepBasketball(state, [], 10_000 + idealMs + 210 + i * 20);
  assert.equal(state.scores.blue, 2);
});
test("activity commands reject malformed moves and nonfinite shot values", () => {
  assert.equal(isValidActivityCommand({ propId: "a", action: "move", from: "e2", to: "e4" }), true);
  for (const extra of [
    { from: "e9", to: "e4" },
    { from: "e2", to: "e4", promotion: "k" },
  ])
    assert.equal(isValidActivityCommand({ propId: "a", action: "move", ...extra }), false);
  for (const speedMps of [NaN, Infinity, 20, -1])
    assert.equal(
      isValidActivityCommand({ propId: "a", action: "shoot", yawRad: 0, elevationRad: 0.9, speedMps }),
      false,
    );
  assert.equal(
    isValidActivityCommand({ propId: "a", action: "shoot", yawRad: 0, elevationRad: NaN, speedMps: 8 }),
    false,
  );
  for (const extra of [
    { action: ["join"] },
    { promotion: ["q"] },
    { from: 2 },
    { speedMps: "8" },
    { yawRad: Infinity },
  ])
    assert.equal(isValidActivityCommand({ propId: "a", action: "join", ...extra }), false);
});
test("activity local coordinates follow rotated editor placements", () => {
  const local = activityLocalPosition({ x: 19, z: 10 }, { x: 10, z: 10, rotation: Math.PI / 2 });
  assert.ok(Math.abs(local.x) < 1e-10);
  assert.equal(local.z, 9);
});
test("a short pass reaches the teammate before the general pickup delay even on a slow tick", () => {
  const state = createBasketballState(10_000);
  const passer = { sessionId: "a", team: "blue" as const, x: 0, z: 0 };
  const receiver = { ...passer, sessionId: "b", z: -1.8 };
  const people = [passer, receiver];
  assert.ok(basketballAction(state, passer, people, { propId: "g", action: "pickup" }, 10_000));
  assert.ok(basketballAction(state, passer, people, { propId: "g", action: "pass" }, 10_100));
  stepBasketball(state, people, 10_350);
  assert.equal(state.ball.ownerSessionId, receiver.sessionId);
});

test("court basketball requires charged possession and scores on descending rim crossing", () => {
  const state = createBasketballState(10_000),
    actor = { sessionId: "a", team: "blue" as const, x: 0, z: -5 };
  state.ball.position = { x: 0, y: 0.12, z: -5 };
  const command = (action: "pickup" | "charge" | "release") => ({
    propId: "g",
    action,
    yawRad: 0,
    elevationRad: Math.PI / 3,
  });
  assert.equal(basketballAction(state, actor, [actor], command("release"), 10_000), false);
  assert.equal(basketballAction(state, actor, [actor], command("pickup"), 10_000), true);
  assert.equal(basketballAction(state, actor, [actor], command("charge"), 10_000), true);
  const chargeMs = basketballTargetChargeMs(5)!;
  assert.equal(basketballAction(state, actor, [actor], command("release"), 10_000 + chargeMs), true);
  state.ball.atMs = 10_000 + chargeMs;
  state.scores.blue = 10;
  for (let i = 1; i < 120 && !state.winnerTeam; i++) stepBasketball(state, [], 10_000 + chargeMs + i * 20);
  assert.equal(state.scores.blue, 12);
  assert.equal(state.winnerTeam, "blue");
});
test("basketball short releases, cancellation and timeout clear charge", () => {
  const s = createBasketballState(10_000),
    p = { sessionId: "a", team: "blue" as const, x: 0, z: 0 };
  const command = (action: "pickup" | "charge" | "release" | "cancel-charge", now: number) =>
    basketballAction(s, p, [p], { propId: "g", action, yawRad: 0, elevationRad: 1 }, now);
  command("pickup", 10_000);
  command("charge", 10_000);
  command("release", 10_010);
  assert.equal(s.chargingSessionId, undefined);
  command("charge", 11_000);
  command("cancel-charge", 11_001);
  assert.equal(s.chargingSessionId, undefined);
  command("charge", 12_000);
  stepBasketball(s, [p], 16_001);
  assert.equal(s.chargingSessionId, undefined);
  assert.equal(s.ball.ownerSessionId, "a");
});
test("missed basketball shots rebound and loose balls reset within bounds", () => {
  const s = createBasketballState(10_000);
  s.ball.position = { x: 2, y: 0.14, z: 4 };
  s.ball.velocity = { x: 0, y: -3, z: 0 };
  s.ball.mode = "shot";
  stepBasketball(s, [], 10_100);
  assert.ok(s.ball.velocity.y > 0);
  assert.ok(s.ball.position.y >= 0.12);
  s.ball.position.x = 8;
  stepBasketball(s, [], 10_200);
  assert.equal(s.ball.position.x, 0);
  assert.equal(s.ball.position.z, 0);
});

test("a fast shot rebounds from each backboard but can miss beside the board", () => {
  for (const side of [-1, 1]) for (const x of [0, 2]) {
    const state = createBasketballState(0);
    state.ball.position = { x, y: 3.4, z: side * 10.3 };
    state.ball.velocity = { x: 0, y: 0, z: side * 12 };
    state.ball.mode = "shot";
    stepBasketball(state, [], 25);
    assert.equal(side * state.ball.velocity.z < 0, x === 0);
  }
});

test("defensive blocks are validated and deflect only nearby opponent shots during the jump", () => {
  assert.equal(isValidActivityCommand({ propId: "g", action: "block" }), true);
  const state = createBasketballState(10_000);
  const shooter = { sessionId: "a", team: "blue" as const, x: 0, z: 0 };
  const defender = { sessionId: "b", team: "orange" as const, x: 0, z: -1 };
  const people = [shooter, defender];
  basketballAction(state, shooter, people, { propId: "g", action: "pickup" }, 10_000);
  assert.equal(basketballAction(state, shooter, people, { propId: "g", action: "block" }, 10_010), false);
  assert.equal(basketballAction(state, defender, people, { propId: "g", action: "block" }, 10_010), true);
  assert.equal(basketballAction(state, defender, people, { propId: "g", action: "block" }, 10_100), false);
  basketballAction(state, shooter, people, { propId: "g", action: "charge" }, 10_000);
  basketballAction(state, shooter, people, { propId: "g", action: "release", yawRad: 0, elevationRad: 1 }, 10_300);
  assert.equal(state.actions?.a?.kind, "shoot");
  assert.equal(state.actions?.b?.kind, "block");
  state.ball.position = { x: 0, y: 2.5, z: -0.7 };
  state.ball.velocity = { x: 0, y: 2, z: -12 };
  stepBasketball(state, people, 10_325);
  assert.equal(state.ball.mode, "loose");
  assert.ok(state.ball.velocity.z > 0);
  assert.equal(state.shotTeam, undefined);
  assert.equal(state.ball.ownerSessionId, undefined);
  stepBasketball(state, people, 12_000);
  assert.deepEqual(state.actions, {});
});

test("blocks miss distant, friendly and expired shots", () => {
  for (const scenario of ["distant", "friendly", "expired"]) {
    const state = createBasketballState(10_000);
    const defender = { sessionId: "b", team: "orange" as const, x: scenario === "distant" ? 3 : 0, z: 0 };
    basketballAction(state, defender, [defender], { propId: "g", action: "block" }, 10_000);
    state.ball.mode = "shot";
    state.shotTeam = scenario === "friendly" ? "orange" : "blue";
    state.ball.position = { x: 0, y: 2.5, z: 0.2 };
    state.ball.velocity = { x: 0, y: 0, z: -10 };
    state.ball.atMs = scenario === "expired" ? 11_000 : 10_200;
    stepBasketball(state, [defender], state.ball.atMs + 20);
    assert.equal(state.ball.mode, "shot", scenario);
  }
});

test("a defensive steal attempt can transition into a block without sharing its cooldown", () => {
  const state = createBasketballState(10_000);
  const defender = { sessionId: "b", team: "orange" as const, x: 0, z: 0 };
  assert.equal(basketballAction(state, defender, [defender], { propId: "g", action: "steal" }, 10_000), true);
  assert.equal(state.actions?.b?.kind, "steal");
  assert.equal(basketballAction(state, defender, [defender], { propId: "g", action: "block" }, 10_100), true);
  assert.equal(state.actions?.b?.kind, "block");
});

test("delayed frames evaluate blocks at contact time rather than the tick end", () => {
  for (const timing of ["late", "early"] as const) {
    const state = createBasketballState(10_000);
    const defender = { sessionId: "b", team: "orange" as const, x: 0, z: 0 };
    state.actions = { b: { kind: "block", startedAtMs: timing === "late" ? 10_200 : 9_400 } };
    state.ball.mode = "shot";
    state.ball.position = { x: 0, y: 2, z: 2 };
    state.ball.velocity = { x: 0, y: 0, z: -40 };
    state.shotTeam = "blue";
    state.shotBySessionId = "a";
    state.shotPoints = 3;
    state.releasedAtMs = 10_000;
    stepBasketball(state, [defender], 10_250);
    assert.equal(state.ball.mode, timing === "late" ? "shot" : "loose", timing);
    if (timing === "early") {
      assert.equal(state.shotTeam, undefined);
      assert.equal(state.shotBySessionId, undefined);
      assert.equal(state.shotPoints, undefined);
      assert.equal(state.ball.ownerSessionId, undefined);
      assert.equal(state.chargingSessionId, undefined);
    }
  }
});

test("a successful theft clears the shooter's active charge", () => {
  const state = createBasketballState(10_000);
  const shooter = { sessionId: "a", team: "blue" as const, x: 0, z: 0 };
  const defender = { sessionId: "b", team: "orange" as const, x: 0, z: 0.5 };
  const people = [shooter, defender];
  basketballAction(state, shooter, people, { propId: "g", action: "pickup" }, 10_000);
  basketballAction(state, shooter, people, { propId: "g", action: "charge" }, 10_100);
  basketballAction(state, defender, people, { propId: "g", action: "steal" }, 10_500);
  assert.equal(state.ball.ownerSessionId, "b");
  assert.equal(state.chargingSessionId, undefined);
  assert.equal(state.chargeStartedAtMs, undefined);
  assert.equal(basketballAction(state, shooter, people, { propId: "g", action: "release", yawRad: 0, elevationRad: 1 }, 10_600), false);
});
