import test from "node:test";
import assert from "node:assert/strict";
import {
  createPingpongState,
  pingpongAction,
  stepPingpong,
  pingpongInReach,
  pingpongBouncedFor,
  type PingpongPerson,
  type PingpongState,
} from "./pingpong.js";
const blue: PingpongPerson = {
  sessionId: "a",
  team: "blue",
  x: 0,
  z: 3,
  rotation: Math.PI,
};
const orange: PingpongPerson = {
  sessionId: "b",
  team: "orange",
  x: 0,
  z: -3,
  rotation: 0,
};
function advance(s: PingpongState, ms: number) {
  const start = s.shuttle.atMs;
  for (let t = start + 10; t <= start + ms; t += 10) stepPingpong(s, t);
}
test("a serve must bounce on each side before an opponent can return", () => {
  const s = createPingpongState(1000);
  assert.equal(pingpongAction(s, orange, "hit", 1000), false);
  assert.equal(pingpongAction(s, blue, "hit", 1000), true);
  assert.equal(pingpongInReach(s, orange), false);
  advance(s, 600);
  assert.equal(s.serveBouncePending, false);
  assert.equal(s.bounces, 0);
  assert.equal(s.expectedBounceTeam, "orange");
  assert.equal(s.rally, true);
  advance(s, 1200);
  assert.equal(pingpongBouncedFor(s, "orange"), true);
  assert.equal(pingpongInReach(s, orange), true);
  assert.equal(pingpongAction(s, orange, "hit", s.shuttle.atMs), true);
  advance(s, 1100);
  assert.equal(s.rally, true);
  assert.equal(pingpongBouncedFor(s, "blue"), true);
  assert.equal(pingpongInReach(s, blue), true);
});
test("volleying, wrong half, consecutive contacts and distant swings are denied", () => {
  const s = createPingpongState(1000);
  pingpongAction(s, blue, "hit", 1000);
  assert.equal(pingpongAction(s, blue, "hit", 1400), false);
  advance(s, 1800);
  assert.equal(
    pingpongAction(s, { ...orange, x: 3 }, "hit", s.shuttle.atMs),
    false,
  );
  assert.equal(
    pingpongAction(s, { ...orange, z: 3 }, "hit", s.shuttle.atMs),
    false,
  );
});
test("a second receiver bounce or missed legal return awards the hitter", () => {
  const s = createPingpongState(1000);
  pingpongAction(s, blue, "hit", 1000);
  advance(s, 4500);
  assert.equal(s.scores.blue, 1);
  assert.equal(s.rally, false);
});
test("net faults award the opponent and games finish at seven", () => {
  const s = createPingpongState(1000);
  s.scores.orange = 6;
  s.rally = true;
  s.lastHitTeam = "blue";
  s.expectedBounceTeam = "orange";
  s.shuttle = {
    position: { x: 0, y: 0.83, z: 0.1 },
    velocity: { x: 0, y: 0, z: -3 },
    atMs: 1000,
  };
  advance(s, 100);
  assert.equal(s.scores.orange, 7);
  assert.equal(s.winnerTeam, "orange");
  assert.equal(pingpongAction(s, orange, "hit", 3000), false);
});
test("a player standing on the table cannot hit", () => {
  const s = createPingpongState(1000);
  assert.equal(pingpongAction(s, { ...blue, z: 1 }, "hit", 1000), false);
});
test("table tennis snapshots validate with the shared wire contract", async () => {
  const { isServerEvent } = await import("./officeProtocol/events.js");
  const payload = {
    serverTimeMs: 1000,
    activities: [
      {
        propId: "table",
        kind: "pingpong",
        phase: "playing",
        players: [],
        startedAtMs: 1000,
        pingpong: createPingpongState(1000),
      },
    ],
  };
  assert.equal(
    isServerEvent("activity-state", JSON.parse(JSON.stringify(payload))),
    true,
  );
  payload.activities[0].pingpong.bounces = -1;
  assert.equal(isServerEvent("activity-state", payload), false);
});
