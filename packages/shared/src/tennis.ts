import type { ActivityVector } from "./activities.js";

export const TENNIS_WIDTH_M = 10;
export const TENNIS_DEPTH_M = 24;
export const TENNIS_NET_HEIGHT_M = 0.92;
export const TENNIS_TARGET_POINTS = 7;
export const TENNIS_GRAVITY_MPS2 = 6;
export const TENNIS_HIT_REACH_M = 3;
export const TENNIS_HIT_MAX_HEIGHT_M = 5.5;
export const TENNIS_INPUT_BUFFER_MS = 600;
export const TENNIS_CLEAR_MIN_FLIGHT_S = 2.4;
export const TENNIS_SMASH_MIN_FLIGHT_S = 1.6;
export const TENNIS_ACTION_DURATION_MS = 450;
export const TENNIS_SNAPSHOT_INTERVAL_MS = 100;
const HIT_COOLDOWN_MS = 300;
const SERVE_DELAY_MS = 1_000;
const SERVE_HEIGHT_M = 1.05;
const BALL_RADIUS_M = 0.07;
const MAX_STEP_S = 0.02;
const BOUNCE_UP_SPEED_MPS = 3.2;
const BOUNCE_HORIZONTAL_SPEED_FACTOR = 0.55;
type Team = "blue" | "orange";
export type TennisPerson = { sessionId: string; team: Team; x: number; z: number; rotation: number };
export type TennisState = {
  shuttle: { position: ActivityVector; velocity: ActivityVector; atMs: number };
  scores: Record<Team, number>;
  servingTeam: Team;
  serveReadyAtMs: number;
  rally: boolean;
  bounceCount: number;
  actions: Record<string, { kind: "serve" | "hit" | "smash"; startedAtMs: number }>;
  lastHitTeam?: Team;
  lastHitSessionId?: string;
  winnerTeam?: Team;
};
export const tennisOpposite = (team: Team): Team => team === "blue" ? "orange" : "blue";
export function tennisServePosition(player: Pick<TennisPerson, "x" | "z" | "rotation">): ActivityVector {
  return { x: player.x + Math.cos(player.rotation) * 0.4 + Math.sin(player.rotation) * 0.25,
    y: SERVE_HEIGHT_M, z: player.z - Math.sin(player.rotation) * 0.4 + Math.cos(player.rotation) * 0.25 };
}
const half = (team: Team) => team === "blue" ? 1 : -1;
export function tennisInReach(state: TennisState, player: Pick<TennisPerson, "x" | "z" | "team">, smash = false): boolean {
  const point = state.shuttle.position;
  return state.rally && state.lastHitTeam !== player.team && insideTennisCourt(player)
    && player.z * half(player.team) >= 0.3 && point.z * half(player.team) >= 0
    && Math.hypot(player.x - point.x, player.z - point.z) <= TENNIS_HIT_REACH_M
    && point.y <= TENNIS_HIT_MAX_HEIGHT_M && point.y >= (smash ? 1.8 : BALL_RADIUS_M);
}
export function insideTennisCourt(point: { x: number; z: number }, marginM = 0) {
  return Math.abs(point.x) <= TENNIS_WIDTH_M / 2 + marginM && Math.abs(point.z) <= TENNIS_DEPTH_M / 2 + marginM;
}
export function createTennisState(nowMs: number): TennisState {
  return { shuttle: { position: { x: 0, y: SERVE_HEIGHT_M, z: 4 }, velocity: { x: 0, y: 0, z: 0 }, atMs: nowMs },
    scores: { blue: 0, orange: 0 }, servingTeam: "blue", serveReadyAtMs: nowMs, rally: false, bounceCount: 0, actions: {} };
}
export function tennisAction(state: TennisState, player: TennisPerson, action: string, nowMs: number): boolean {
  if ((action !== "hit" && action !== "smash") || state.winnerTeam || !insideTennisCourt(player) || player.z * half(player.team) < 0.3) return false;
  const previous = state.actions[player.sessionId];
  if (previous && nowMs - previous.startedAtMs < HIT_COOLDOWN_MS) return false;
  const direction = -half(player.team);
  const shuttle = state.shuttle;
  const serving = !state.rally;
  if (!state.rally) {
    if (state.servingTeam !== player.team || nowMs < state.serveReadyAtMs || action === "smash") return false;
    shuttle.position = tennisServePosition(player);
  } else if (!tennisInReach(state, player, action === "smash")) return false;
  if (action === "smash" && shuttle.position.y < 1.8) return false;
  const targetX = Math.max(-4, Math.min(4, player.x + Math.sin(player.rotation) * 3));
  const targetZ = direction * (action === "smash" ? 5.5 : 7);
  const distanceM = Math.hypot(targetX - shuttle.position.x, targetZ - shuttle.position.z);
  const durationS = action === "smash" ? Math.max(TENNIS_SMASH_MIN_FLIGHT_S, distanceM / 9) : Math.max(TENNIS_CLEAR_MIN_FLIGHT_S, distanceM / 4.5);
  shuttle.velocity = { x: (targetX - shuttle.position.x) / durationS,
    z: (targetZ - shuttle.position.z) / durationS,
    y: (BALL_RADIUS_M - shuttle.position.y + TENNIS_GRAVITY_MPS2 * durationS * durationS / 2) / durationS };
  shuttle.atMs = nowMs;
  state.lastHitTeam = player.team;
  state.lastHitSessionId = player.sessionId;
  state.actions[player.sessionId] = { kind: serving ? "serve" : action, startedAtMs: nowMs };
  state.rally = true;
  state.bounceCount = 0;
  return true;
}
function point(state: TennisState, team: Team, nowMs: number): Team {
  state.scores[team]++;
  state.servingTeam = team;
  state.serveReadyAtMs = nowMs + SERVE_DELAY_MS;
  state.rally = false;
  state.bounceCount = 0;
  state.shuttle.position = { x: 0, y: SERVE_HEIGHT_M, z: half(team) * 4 };
  state.shuttle.velocity = { x: 0, y: 0, z: 0 };
  if (state.scores[team] >= TENNIS_TARGET_POINTS) state.winnerTeam = team;
  return team;
}
export function stepTennis(state: TennisState, nowMs: number): Team | undefined {
  const shuttle = state.shuttle;
  const dtS = Math.max(0, Math.min(0.25, (nowMs - shuttle.atMs) / 1000));
  shuttle.atMs = nowMs;
  for (const [id, action] of Object.entries(state.actions)) if (nowMs - action.startedAtMs >= TENNIS_ACTION_DURATION_MS) delete state.actions[id];
  if (!state.rally || !state.lastHitTeam || state.winnerTeam) return;
  for (let elapsedS = 0; elapsedS < dtS;) {
    const dt = Math.min(MAX_STEP_S, dtS - elapsedS);
    elapsedS += dt;
    const before = { ...shuttle.position };
    shuttle.position.x += shuttle.velocity.x * dt;
    shuttle.position.z += shuttle.velocity.z * dt;
    shuttle.position.y += shuttle.velocity.y * dt - TENNIS_GRAVITY_MPS2 * dt * dt / 2;
    shuttle.velocity.y -= TENNIS_GRAVITY_MPS2 * dt;
    if (before.z * shuttle.position.z <= 0 && before.z !== shuttle.position.z) {
      const t = -before.z / (shuttle.position.z - before.z);
      const heightM = before.y + (shuttle.position.y - before.y) * t;
      if (heightM <= TENNIS_NET_HEIGHT_M + BALL_RADIUS_M) return point(state, tennisOpposite(state.lastHitTeam), nowMs);
    }
    if (shuttle.position.y <= BALL_RADIUS_M) {
      const successful = insideTennisCourt(shuttle.position) && shuttle.position.z * half(state.lastHitTeam) < 0;
      if (state.bounceCount >= 1) return point(state, state.lastHitTeam, nowMs);
      if (!successful) return point(state, tennisOpposite(state.lastHitTeam), nowMs);
      state.bounceCount = 1;
      shuttle.position.y = BALL_RADIUS_M;
      shuttle.velocity.y = BOUNCE_UP_SPEED_MPS;
      shuttle.velocity.x *= BOUNCE_HORIZONTAL_SPEED_FACTOR;
      shuttle.velocity.z *= BOUNCE_HORIZONTAL_SPEED_FACTOR;
    }
  }
}
