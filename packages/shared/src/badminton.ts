import type { ActivityVector } from "./activities.js";

export const BADMINTON_WIDTH_M = 6;
export const BADMINTON_DEPTH_M = 14;
export const BADMINTON_NET_HEIGHT_M = 1.55;
export const BADMINTON_TARGET_POINTS = 7;
export const BADMINTON_GRAVITY_MPS2 = 4.8;
export const BADMINTON_HIT_REACH_M = 2.7;
export const BADMINTON_HIT_MAX_HEIGHT_M = 5.5;
export const BADMINTON_INPUT_BUFFER_MS = 500;
export const BADMINTON_CLEAR_MIN_FLIGHT_S = 2;
export const BADMINTON_SMASH_MIN_FLIGHT_S = 1.15;
export const BADMINTON_ACTION_DURATION_MS = 450;
export const BADMINTON_SNAPSHOT_INTERVAL_MS = 100;
const HIT_COOLDOWN_MS = 300;
const SERVE_DELAY_MS = 1_000;
const SERVE_HEIGHT_M = 1.05;
const SHUTTLE_RADIUS_M = 0.06;
const MAX_STEP_S = 0.02;
type Team = "blue" | "orange";
export type BadmintonPerson = { sessionId: string; team: Team; x: number; z: number; rotation: number };
export type BadmintonState = {
  shuttle: { position: ActivityVector; velocity: ActivityVector; atMs: number };
  scores: Record<Team, number>;
  servingTeam: Team;
  serveReadyAtMs: number;
  rally: boolean;
  actions: Record<string, { kind: "hit" | "smash"; startedAtMs: number }>;
  lastHitTeam?: Team;
  lastHitSessionId?: string;
  winnerTeam?: Team;
};
export const badmintonOpposite = (team: Team): Team => team === "blue" ? "orange" : "blue";
export function badmintonServePosition(player: Pick<BadmintonPerson, "x" | "z" | "rotation">): ActivityVector {
  return { x: player.x + Math.cos(player.rotation) * 0.4 + Math.sin(player.rotation) * 0.25,
    y: SERVE_HEIGHT_M, z: player.z - Math.sin(player.rotation) * 0.4 + Math.cos(player.rotation) * 0.25 };
}
const half = (team: Team) => team === "blue" ? 1 : -1;
export function badmintonInReach(state: BadmintonState, player: Pick<BadmintonPerson, "x" | "z" | "team">, smash = false): boolean {
  const point = state.shuttle.position;
  return state.rally && state.lastHitTeam !== player.team && insideBadmintonCourt(player)
    && player.z * half(player.team) >= 0.3 && point.z * half(player.team) >= 0
    && Math.hypot(player.x - point.x, player.z - point.z) <= BADMINTON_HIT_REACH_M
    && point.y <= BADMINTON_HIT_MAX_HEIGHT_M && point.y >= (smash ? 1.8 : SHUTTLE_RADIUS_M);
}
export function insideBadmintonCourt(point: { x: number; z: number }, marginM = 0) {
  return Math.abs(point.x) <= BADMINTON_WIDTH_M / 2 + marginM && Math.abs(point.z) <= BADMINTON_DEPTH_M / 2 + marginM;
}
export function createBadmintonState(nowMs: number): BadmintonState {
  return { shuttle: { position: { x: 0, y: SERVE_HEIGHT_M, z: 4 }, velocity: { x: 0, y: 0, z: 0 }, atMs: nowMs },
    scores: { blue: 0, orange: 0 }, servingTeam: "blue", serveReadyAtMs: nowMs, rally: false, actions: {} };
}
export function badmintonAction(state: BadmintonState, player: BadmintonPerson, action: string, nowMs: number): boolean {
  if ((action !== "hit" && action !== "smash") || state.winnerTeam || !insideBadmintonCourt(player) || player.z * half(player.team) < 0.3) return false;
  const previous = state.actions[player.sessionId];
  if (previous && nowMs - previous.startedAtMs < HIT_COOLDOWN_MS) return false;
  const direction = -half(player.team);
  const shuttle = state.shuttle;
  if (!state.rally) {
    if (state.servingTeam !== player.team || nowMs < state.serveReadyAtMs || action === "smash") return false;
    shuttle.position = badmintonServePosition(player);
  } else if (!badmintonInReach(state, player, action === "smash")) return false;
  if (action === "smash" && shuttle.position.y < 1.8) return false;
  const targetX = Math.max(-2.4, Math.min(2.4, player.x + Math.sin(player.rotation) * 3));
  const targetZ = direction * (action === "smash" ? 3.3 : 4.5);
  const distanceM = Math.hypot(targetX - shuttle.position.x, targetZ - shuttle.position.z);
  const durationS = action === "smash" ? Math.max(BADMINTON_SMASH_MIN_FLIGHT_S, distanceM / 9) : Math.max(BADMINTON_CLEAR_MIN_FLIGHT_S, distanceM / 4.5);
  shuttle.velocity = { x: (targetX - shuttle.position.x) / durationS,
    z: (targetZ - shuttle.position.z) / durationS,
    y: (SHUTTLE_RADIUS_M - shuttle.position.y + BADMINTON_GRAVITY_MPS2 * durationS * durationS / 2) / durationS };
  shuttle.atMs = nowMs;
  state.lastHitTeam = player.team;
  state.lastHitSessionId = player.sessionId;
  state.actions[player.sessionId] = { kind: action, startedAtMs: nowMs };
  state.rally = true;
  return true;
}
function point(state: BadmintonState, team: Team, nowMs: number): Team {
  state.scores[team]++;
  state.servingTeam = team;
  state.serveReadyAtMs = nowMs + SERVE_DELAY_MS;
  state.rally = false;
  state.shuttle.position = { x: 0, y: SERVE_HEIGHT_M, z: half(team) * 4 };
  state.shuttle.velocity = { x: 0, y: 0, z: 0 };
  if (state.scores[team] >= BADMINTON_TARGET_POINTS) state.winnerTeam = team;
  return team;
}
export function stepBadminton(state: BadmintonState, nowMs: number): Team | undefined {
  const shuttle = state.shuttle;
  const dtS = Math.max(0, Math.min(0.25, (nowMs - shuttle.atMs) / 1000));
  shuttle.atMs = nowMs;
  for (const [id, action] of Object.entries(state.actions)) if (nowMs - action.startedAtMs >= BADMINTON_ACTION_DURATION_MS) delete state.actions[id];
  if (!state.rally || !state.lastHitTeam || state.winnerTeam) return;
  for (let elapsedS = 0; elapsedS < dtS;) {
    const dt = Math.min(MAX_STEP_S, dtS - elapsedS);
    elapsedS += dt;
    const before = { ...shuttle.position };
    shuttle.position.x += shuttle.velocity.x * dt;
    shuttle.position.z += shuttle.velocity.z * dt;
    shuttle.position.y += shuttle.velocity.y * dt - BADMINTON_GRAVITY_MPS2 * dt * dt / 2;
    shuttle.velocity.y -= BADMINTON_GRAVITY_MPS2 * dt;
    if (before.z * shuttle.position.z <= 0 && before.z !== shuttle.position.z) {
      const t = -before.z / (shuttle.position.z - before.z);
      const heightM = before.y + (shuttle.position.y - before.y) * t;
      if (heightM <= BADMINTON_NET_HEIGHT_M + SHUTTLE_RADIUS_M) return point(state, badmintonOpposite(state.lastHitTeam), nowMs);
    }
    if (shuttle.position.y <= SHUTTLE_RADIUS_M) {
      const successful = insideBadmintonCourt(shuttle.position) && shuttle.position.z * half(state.lastHitTeam) < 0;
      return point(state, successful ? state.lastHitTeam : badmintonOpposite(state.lastHitTeam), nowMs);
    }
  }
}
