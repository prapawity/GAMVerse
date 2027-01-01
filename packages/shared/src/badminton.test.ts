import test from "node:test";
import assert from "node:assert/strict";
import { badmintonAction, createBadmintonState, stepBadminton } from "./badminton.js";
const blue = { sessionId: "a", team: "blue" as const, x: 0, z: 4, rotation: Math.PI };
const orange = { sessionId: "b", team: "orange" as const, x: 0, z: -4, rotation: 0 };
test("casual clears allow two seconds to react and can return while retreating", () => {
  const state = createBadmintonState(1000);
  assert.equal(badmintonAction(state, { ...blue, rotation: 0 }, "hit", 1000), true);
  for (let now = 1050; now <= 2700; now += 50) stepBadminton(state, now);
  assert.equal(state.rally, true);
  state.shuttle.position = { x: 2.5, y: 4.8, z: -4 };
  assert.equal(badmintonAction(state, { ...orange, rotation: Math.PI }, "hit", 2800), true);
});
test("badminton serves from own half, returns only in reach, and scores a landing", () => {
  const state = createBadmintonState(1000);
  assert.equal(badmintonAction(state, orange, "hit", 1000), false);
  assert.equal(badmintonAction(state, { ...blue, z: -1 }, "hit", 1000), false);
  assert.equal(badmintonAction(state, blue, "hit", 1000), true);
  assert.equal(badmintonAction(state, blue, "hit", 1400), false);
  assert.equal(badmintonAction(state, { ...orange, x: 3 }, "hit", 1100), false);
  for (let now = 1050; now < 4000 && state.rally; now += 50) stepBadminton(state, now);
  assert.equal(state.scores.blue, 1);
  assert.equal(state.rally, false);
});
test("badminton net fault awards opponent, smash needs height, winner stops play", () => {
  const state = createBadmintonState(1000);
  assert.equal(badmintonAction(state, blue, "smash", 1000), false);
  badmintonAction(state, blue, "hit", 1000);
  state.shuttle.position = { x: 0, y: 1, z: 0.1 };
  state.shuttle.velocity = { x: 0, y: 0, z: -10 };
  state.shuttle.atMs = 1000;
  stepBadminton(state, 1050);
  assert.equal(state.scores.orange, 1);
  assert.equal(state.servingTeam, "orange");
  state.scores.orange = 6;
  state.rally = true;
  state.lastHitTeam = "orange";
  state.shuttle.position = { x: 0, y: .05, z: 4 };
  state.shuttle.velocity = { x: 0, y: -1, z: 0 };
  stepBadminton(state, 1100);
  assert.equal(state.winnerTeam, "orange");
  assert.equal(badmintonAction(state, orange, "hit", 3000), false);
});

test("badminton returns change the hitter and cannot reach through the net or away from court", () => {
  const state = createBadmintonState(1000);
  badmintonAction(state, blue, "hit", 1000);
  state.shuttle.position = { x: 0, y: 2.8, z: -.3 };
  assert.equal(badmintonAction(state, { ...blue, z: .3 }, "hit", 1400), false);
  state.shuttle.position = { x: 0, y: 2.8, z: -4 };
  assert.equal(badmintonAction(state, { ...orange, x: 4 }, "hit", 1400), false);
  assert.equal(badmintonAction(state, orange, "smash", 1400), true);
  assert.equal(state.lastHitTeam, "orange");
  assert.ok(state.shuttle.velocity.z > 0);
  assert.equal(state.actions.b?.kind, "smash");
});
