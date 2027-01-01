import type { ActivityVector } from "./activities.js";
import type { BadmintonPerson, BadmintonState } from "./badminton.js";
export const PINGPONG_WIDTH_M = 6,
  PINGPONG_DEPTH_M = 9;
export const PINGPONG_TABLE_WIDTH_M = 2.75,
  PINGPONG_TABLE_DEPTH_M = 5;
export const PINGPONG_TABLE_HEIGHT_M = 0.76,
  PINGPONG_NET_HEIGHT_M = 0.92;
export const PINGPONG_GRAVITY_MPS2 = 4.8,
  PINGPONG_BALL_RADIUS_M = 0.04;
export const PINGPONG_TARGET_POINTS = 7,
  PINGPONG_INPUT_BUFFER_MS = 500,
  PINGPONG_ACTION_DURATION_MS = 450;
export const PINGPONG_SNAPSHOT_INTERVAL_MS = 100,
  PINGPONG_HIT_REACH_M = 2.1;
const SERVE_HEIGHT_M = 1.15,
  SERVE_POSITION_Z_M = 2.3,
  AIM_LIMIT_X_M = 1,
  AIM_STEERING_M = 0.5;
const END_CLEARANCE_M = 0.1,
  HIT_MAX_HEIGHT_M = 2.5,
  SMASH_MIN_HEIGHT_M = 1.05;
const MAX_TICK_S = 0.25,
  COURT_ESCAPE_MARGIN_M = 1;
const HIT_COOLDOWN_MS = 250,
  SERVE_DELAY_MS = 1000,
  MAX_STEP_S = 0.01;
const RETURN_FLIGHT_S = 1.05,
  SMASH_FLIGHT_S = 0.85,
  SERVE_FIRST_FLIGHT_S = 0.55,
  SERVE_SECOND_FLIGHT_S = 1.15;
const BOUNCE_SPEED_MPS = 2.6,
  TABLE_TARGET_Z_M = 1.7,
  SERVE_FIRST_Z_M = 0.9;
type Team = "blue" | "orange";
export type PingpongPerson = BadmintonPerson;
export type PingpongState = BadmintonState & {
  bounces: number;
  expectedBounceTeam?: Team;
  serveBouncePending: boolean;
};
const side = (team: Team) => (team === "blue" ? 1 : -1);
const other = (team: Team): Team => (team === "blue" ? "orange" : "blue");
export const insidePingpongCourt = (
  p: {
    x: number;
    z: number;
  },
  marginM = 0,
) =>
  Math.abs(p.x) <= PINGPONG_WIDTH_M / 2 + marginM &&
  Math.abs(p.z) <= PINGPONG_DEPTH_M / 2 + marginM;
const onTable = (p: ActivityVector) =>
  Math.abs(p.x) <= PINGPONG_TABLE_WIDTH_M / 2 &&
  Math.abs(p.z) <= PINGPONG_TABLE_DEPTH_M / 2;
export function pingpongServePosition(
  p: Pick<PingpongPerson, "x" | "z" | "rotation">,
): ActivityVector {
  return {
    x: Math.max(-AIM_LIMIT_X_M, Math.min(AIM_LIMIT_X_M, p.x)),
    y: SERVE_HEIGHT_M,
    z: Math.sign(p.z || 1) * SERVE_POSITION_Z_M,
  };
}
export function createPingpongState(nowMs: number): PingpongState {
  return {
    shuttle: {
      position: { x: 0, y: SERVE_HEIGHT_M, z: SERVE_POSITION_Z_M },
      velocity: { x: 0, y: 0, z: 0 },
      atMs: nowMs,
    },
    scores: { blue: 0, orange: 0 },
    servingTeam: "blue",
    serveReadyAtMs: nowMs,
    rally: false,
    actions: {},
    bounces: 0,
    serveBouncePending: false,
  };
}
export function pingpongAtEnd(p: Pick<PingpongPerson, "x" | "z" | "team">) {
  return (
    insidePingpongCourt(p) &&
    p.z * side(p.team) >= PINGPONG_TABLE_DEPTH_M / 2 + END_CLEARANCE_M
  );
}
export function pingpongBouncedFor(s: PingpongState, team: Team) {
  return (
    s.rally &&
    !s.serveBouncePending &&
    s.bounces === 1 &&
    s.expectedBounceTeam === team
  );
}
export function pingpongInReach(
  s: PingpongState,
  p: Pick<PingpongPerson, "x" | "z" | "team">,
  smash = false,
) {
  const q = s.shuttle.position;
  return (
    pingpongBouncedFor(s, p.team) &&
    s.lastHitTeam !== p.team &&
    pingpongAtEnd(p) &&
    q.z * side(p.team) > 0 &&
    Math.hypot(p.x - q.x, p.z - q.z) <= PINGPONG_HIT_REACH_M &&
    q.y >= PINGPONG_TABLE_HEIGHT_M &&
    q.y < HIT_MAX_HEIGHT_M &&
    (!smash || q.y >= SMASH_MIN_HEIGHT_M)
  );
}
function launch(s: PingpongState, x: number, z: number, durationS: number) {
  const q = s.shuttle.position;
  s.shuttle.velocity = {
    x: (x - q.x) / durationS,
    z: (z - q.z) / durationS,
    y:
      (PINGPONG_TABLE_HEIGHT_M +
        PINGPONG_BALL_RADIUS_M -
        q.y +
        (PINGPONG_GRAVITY_MPS2 * durationS * durationS) / 2) /
      durationS,
  };
}
export function pingpongAction(
  s: PingpongState,
  p: PingpongPerson,
  action: string,
  nowMs: number,
) {
  if (
    (action !== "hit" && action !== "smash") ||
    s.winnerTeam ||
    !pingpongAtEnd(p)
  )
    return false;
  if (
    nowMs - (s.actions[p.sessionId]?.startedAtMs ?? -Infinity) <
    HIT_COOLDOWN_MS
  )
    return false;
  const serving = !s.rally;
  if (serving) {
    if (
      s.servingTeam !== p.team ||
      nowMs < s.serveReadyAtMs ||
      action !== "hit"
    )
      return false;
    s.shuttle.position = pingpongServePosition(p);
  } else if (!pingpongInReach(s, p, action === "smash")) return false;
  const x = Math.max(
    -AIM_LIMIT_X_M,
    Math.min(AIM_LIMIT_X_M, p.x + Math.sin(p.rotation) * AIM_STEERING_M),
  );
  s.lastHitTeam = p.team;
  s.lastHitSessionId = p.sessionId;
  s.bounces = 0;
  s.serveBouncePending = serving;
  s.expectedBounceTeam = serving ? p.team : other(p.team);
  launch(
    s,
    x,
    side(p.team) * (serving ? SERVE_FIRST_Z_M : -TABLE_TARGET_Z_M),
    serving
      ? SERVE_FIRST_FLIGHT_S
      : action === "smash"
        ? SMASH_FLIGHT_S
        : RETURN_FLIGHT_S,
  );
  s.shuttle.atMs = nowMs;
  s.actions[p.sessionId] = { kind: action, startedAtMs: nowMs };
  s.rally = true;
  return true;
}
function point(s: PingpongState, team: Team, nowMs: number) {
  s.scores[team]++;
  s.servingTeam = team;
  s.serveReadyAtMs = nowMs + SERVE_DELAY_MS;
  s.rally = false;
  s.serveBouncePending = false;
  s.bounces = 0;
  s.shuttle.position = {
    x: 0,
    y: SERVE_HEIGHT_M,
    z: side(team) * SERVE_POSITION_Z_M,
  };
  s.shuttle.velocity = { x: 0, y: 0, z: 0 };
  if (s.scores[team] >= PINGPONG_TARGET_POINTS) s.winnerTeam = team;
  return team;
}
export function stepPingpong(
  s: PingpongState,
  nowMs: number,
): Team | undefined {
  const q = s.shuttle,
    dtS = Math.max(0, Math.min(MAX_TICK_S, (nowMs - q.atMs) / 1000));
  q.atMs = nowMs;
  for (const [id, a] of Object.entries(s.actions))
    if (nowMs - a.startedAtMs >= PINGPONG_ACTION_DURATION_MS)
      delete s.actions[id];
  if (!s.rally || !s.lastHitTeam || s.winnerTeam) return;
  for (let elapsed = 0; elapsed < dtS;) {
    const dt = Math.min(MAX_STEP_S, dtS - elapsed);
    elapsed += dt;
    const before = { ...q.position };
    q.position.x += q.velocity.x * dt;
    q.position.z += q.velocity.z * dt;
    q.position.y += q.velocity.y * dt - (PINGPONG_GRAVITY_MPS2 * dt * dt) / 2;
    q.velocity.y -= PINGPONG_GRAVITY_MPS2 * dt;
    if (before.z * q.position.z <= 0 && before.z !== q.position.z) {
      const t = -before.z / (q.position.z - before.z),
        h = before.y + (q.position.y - before.y) * t;
      if (h <= PINGPONG_NET_HEIGHT_M + PINGPONG_BALL_RADIUS_M)
        return point(s, other(s.lastHitTeam), nowMs);
    }
    const surfaceY = PINGPONG_TABLE_HEIGHT_M + PINGPONG_BALL_RADIUS_M;
    if (
      before.y >= surfaceY &&
      q.position.y <= surfaceY &&
      q.velocity.y < 0 &&
      onTable(q.position)
    ) {
      const bounceTeam: Team = q.position.z >= 0 ? "blue" : "orange";
      if (bounceTeam !== s.expectedBounceTeam)
        return point(s, other(s.lastHitTeam), nowMs);
      q.position.y = surfaceY;
      if (s.serveBouncePending) {
        s.serveBouncePending = false;
        s.expectedBounceTeam = other(s.lastHitTeam);
        launch(
          s,
          q.position.x,
          -side(s.lastHitTeam) * TABLE_TARGET_Z_M,
          SERVE_SECOND_FLIGHT_S,
        );
      } else {
        s.bounces++;
        if (s.bounces > 1) return point(s, s.lastHitTeam, nowMs);
        q.velocity.y = BOUNCE_SPEED_MPS;
      }
    }
    if (
      q.position.y <= PINGPONG_BALL_RADIUS_M ||
      Math.abs(q.position.z) > PINGPONG_DEPTH_M / 2 + COURT_ESCAPE_MARGIN_M ||
      Math.abs(q.position.x) > PINGPONG_WIDTH_M / 2 + COURT_ESCAPE_MARGIN_M
    )
      return point(
        s,
        s.bounces === 1 ? s.lastHitTeam : other(s.lastHitTeam),
        nowMs,
      );
  }
}
