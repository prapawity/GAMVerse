import { BASKETBALL_GRAVITY_MPS2 as GRAVITY_MPS2 } from "./activities.js";
import type { ActivityCommand, ActivityVector } from "./activities.js";
export const BASKETBALL_COURT_WIDTH_M = 14;
export const BASKETBALL_COURT_DEPTH_M = 24;
export const BASKETBALL_HOOP_DISTANCE_M = 10;
export const BASKETBALL_TARGET_POINTS = 11;
export const BASKETBALL_TEAM_SIZE = 3;
export const BASKETBALL_PICKUP_REACH_M = 1.6;
export const BASKETBALL_STEAL_REACH_M = 1.3;
export const BASKETBALL_STEAL_COOLDOWN_MS = 1_500;
export const BASKETBALL_BLOCK_COOLDOWN_MS = 1_200;
export const BASKETBALL_ACTION_DURATION_MS = { pass: 420, shoot: 650, steal: 400, block: 700 } as const;
export const BASKETBALL_BLOCK_REACH_M = 0.9;
export const BASKETBALL_BLOCK_HEIGHT_M = 2.1;
export const BASKETBALL_BLOCK_JUMP_HEIGHT_M = 0.65;
export type BasketballActionKind = keyof typeof BASKETBALL_ACTION_DURATION_MS;
export const BASKETBALL_CHARGE_MAX_MS = 2_600;
export const BASKETBALL_CHARGE_WINDUP_MS = 500;
export const BASKETBALL_CHARGE_MIN_MS = 150;
export const BASKETBALL_CHARGE_TIMEOUT_MS = 4_000;
export const BASKETBALL_CHARGE_MIN_SPEED_MPS = 3;
export const BASKETBALL_CHARGE_MAX_SPEED_MPS = 11;
export function basketballChargeSpeedMps(chargeMs: number) {
  return (
    BASKETBALL_CHARGE_MIN_SPEED_MPS +
    (BASKETBALL_CHARGE_MAX_SPEED_MPS - BASKETBALL_CHARGE_MIN_SPEED_MPS) *
      Math.min(1, Math.max(0, (chargeMs - BASKETBALL_CHARGE_WINDUP_MS) / (BASKETBALL_CHARGE_MAX_MS - BASKETBALL_CHARGE_WINDUP_MS)))
  );
}
export function basketballTargetChargeMs(distanceM: number, elevationRad = Math.PI / 3) {
  if (!Number.isFinite(distanceM) || !Number.isFinite(elevationRad) || distanceM <= 0 || elevationRad <= 0 || elevationRad >= Math.PI / 2)
    return undefined;
  // Scoring requires descending through the rim, so a steep close shot has no assisted target.
  if (distanceM * Math.tan(elevationRad) <= 2 * (BASKETBALL_HOOP_HEIGHT_M - BALL_RELEASE_HEIGHT_M))
    return undefined;
  const denominator = 2 * Math.cos(elevationRad) ** 2 * (distanceM * Math.tan(elevationRad) - (BASKETBALL_HOOP_HEIGHT_M - BALL_RELEASE_HEIGHT_M));
  if (denominator <= 0) return undefined;
  const speed = Math.sqrt((GRAVITY_MPS2 * distanceM ** 2) / denominator);
  return speed < BASKETBALL_CHARGE_MIN_SPEED_MPS || speed > BASKETBALL_CHARGE_MAX_SPEED_MPS
    ? undefined
    : ((speed - BASKETBALL_CHARGE_MIN_SPEED_MPS) /
        (BASKETBALL_CHARGE_MAX_SPEED_MPS - BASKETBALL_CHARGE_MIN_SPEED_MPS)) *
        (BASKETBALL_CHARGE_MAX_MS - BASKETBALL_CHARGE_WINDUP_MS) + BASKETBALL_CHARGE_WINDUP_MS;
}
export const BASKETBALL_SNAPSHOT_INTERVAL_MS = 100;
// The front of the backboard lies behind the rim. Resolve the swept ball centre against either end.
export const BACKBOARD_OFFSET_M = 9 / 16;
export const BACKBOARD_HALF_WIDTH_M = 1;
const BACKBOARD_RESTITUTION = 0.67;
export const BASKETBALL_TIMING_ASSIST_MS = 250;
export const BASKETBALL_HOOP_HEIGHT_M = 3.05;
export const BASKETBALL_HOOP_RADIUS_M = 0.28;
const BALL_RADIUS_M = 0.12;
const BALL_RELEASE_HEIGHT_M = 1.8;
export const BASKETBALL_THREE_POINT_DISTANCE_M = 6.75;
const PICKUP_DELAY_MS = 350;
const BOUNCE_RESTITUTION = 0.65;
const GROUND_DAMPING_PER_S = 1.4;
const PASS_SPEED_MPS = 6.5;
const PASS_CATCH_REACH_M = 0.9;
const SIMULATION_MAX_STEP_S = 0.025;
export type BasketballTeam = "blue" | "orange";
export type BasketballPerson = { sessionId: string; team: BasketballTeam; x: number; z: number };
export type BasketballState = {
  actions?: Record<string, { kind: BasketballActionKind; startedAtMs: number }>;
  ball: {
    position: ActivityVector;
    velocity: ActivityVector;
    ownerSessionId?: string;
    mode: "loose" | "held" | "shot" | "pass";
    atMs: number;
  };
  scores: Record<BasketballTeam, number>;
  winnerTeam?: BasketballTeam;
  chargingSessionId?: string;
  chargeStartedAtMs?: number;
  releasedAtMs: number;
  shotBySessionId?: string;
  shotTeam?: BasketballTeam;
  shotPoints?: number;
  releasedBySessionId?: string;
};
export function createBasketballState(nowMs: number): BasketballState {
  return {
    ball: { position: { x: 0, y: BALL_RADIUS_M, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, mode: "loose", atMs: nowMs },
    scores: { blue: 0, orange: 0 },
    releasedAtMs: 0,
    actions: {},
  };
}
export function insideBasketballCourt(p: { x: number; z: number }, marginM = 0) {
  return (
    Math.abs(p.x) <= BASKETBALL_COURT_WIDTH_M / 2 + marginM && Math.abs(p.z) <= BASKETBALL_COURT_DEPTH_M / 2 + marginM
  );
}
export function basketballTeam(players: readonly { team?: BasketballTeam }[]): BasketballTeam | undefined {
  const blue = players.filter((p) => p.team === "blue").length,
    orange = players.filter((p) => p.team === "orange").length;
  return blue < BASKETBALL_TEAM_SIZE && blue <= orange
    ? "blue"
    : orange < BASKETBALL_TEAM_SIZE
      ? "orange"
      : blue < BASKETBALL_TEAM_SIZE
        ? "blue"
        : undefined;
}
function hold(state: BasketballState, p: BasketballPerson) {
  state.ball.ownerSessionId = p.sessionId;
  state.ball.mode = "held";
  state.ball.position = { x: p.x, y: 0.8, z: p.z };
  state.ball.velocity = { x: 0, y: 0, z: 0 };
  state.shotTeam = undefined;
  state.shotBySessionId = undefined;
}
export function dropBasketball(state: BasketballState) {
  state.ball.ownerSessionId = undefined;
  state.ball.mode = "loose";
  state.ball.position.y = Math.max(BALL_RADIUS_M, state.ball.position.y);
  state.chargingSessionId = undefined;
  state.chargeStartedAtMs = undefined;
}
export function basketballAction(
  state: BasketballState,
  player: BasketballPerson,
  people: readonly BasketballPerson[],
  command: ActivityCommand,
  nowMs: number,
): boolean {
  if (state.winnerTeam || !insideBasketballCourt(player)) return false;
  const ball = state.ball;
  const distance = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.hypot(p.x - q.x, p.z - q.z);
  const animate = (kind: BasketballActionKind) => {
    state.actions ??= {};
    state.actions[player.sessionId] = { kind, startedAtMs: nowMs };
  };
  if (command.action === "block") {
    if (ball.ownerSessionId === player.sessionId) return false;
    const previous = state.actions?.[player.sessionId];
    if (previous?.kind === "block" && nowMs - previous.startedAtMs < BASKETBALL_BLOCK_COOLDOWN_MS) return false;
    animate("block");
    return true;
  }
  if (command.action === "pickup") {
    if (
      ball.ownerSessionId ||
      ball.position.y > BALL_RELEASE_HEIGHT_M ||
      distance(player, ball.position) > BASKETBALL_PICKUP_REACH_M ||
      nowMs - state.releasedAtMs < PICKUP_DELAY_MS
    )
      return false;
    hold(state, player);
    return true;
  }
  if (command.action === "steal") {
    if (ball.ownerSessionId === player.sessionId) return false;
    animate("steal");
    const owner = people.find((p) => p.sessionId === ball.ownerSessionId);
    if (
      !owner ||
      owner.team === player.team ||
      distance(owner, player) > BASKETBALL_STEAL_REACH_M ||
      nowMs - state.releasedAtMs < PICKUP_DELAY_MS
    )
      return true;
    state.chargingSessionId = undefined;
    state.chargeStartedAtMs = undefined;
    hold(state, player);
    state.releasedAtMs = nowMs;
    return true;
  }
  if (ball.ownerSessionId !== player.sessionId) return false;
  if (command.action === "cancel-charge") {
    state.chargingSessionId = undefined;
    state.chargeStartedAtMs = undefined;
    return true;
  }
  if (command.action === "charge") {
    if (state.chargingSessionId) return false;
    state.chargingSessionId = player.sessionId;
    state.chargeStartedAtMs = nowMs;
    return true;
  }
  if (command.action === "pass") {
    const targets = people.filter(
      (p) => p.sessionId !== player.sessionId && p.team === player.team && insideBasketballCourt(p),
    );
    const target = command.targetSessionId
      ? targets.find((p) => p.sessionId === command.targetSessionId)
      : targets.sort((a, b) => distance(a, player) - distance(b, player))[0];
    if (!target) return false;
    const d = distance(player, target);
    if (d < 0.1) return false;
    dropBasketball(state);
    ball.mode = "pass";
    ball.atMs = nowMs;
    state.releasedAtMs = nowMs;
    state.releasedBySessionId = player.sessionId;
    ball.position = { x: player.x, y: 1.1, z: player.z };
    ball.velocity = {
      x: ((target.x - player.x) / d) * PASS_SPEED_MPS,
      y: Math.min(5, (GRAVITY_MPS2 * d) / PASS_SPEED_MPS / 2),
      z: ((target.z - player.z) / d) * PASS_SPEED_MPS,
    };
    animate("pass");
    return true;
  }
  if (command.action === "release") {
    if (state.chargingSessionId !== player.sessionId || state.chargeStartedAtMs === undefined) return false;
    const chargedMs = nowMs - state.chargeStartedAtMs;
    if (chargedMs < BASKETBALL_CHARGE_MIN_MS || chargedMs > BASKETBALL_CHARGE_TIMEOUT_MS) {
      state.chargingSessionId = undefined;
      state.chargeStartedAtMs = undefined;
      return true;
    }
    const elevation = command.elevationRad!, yaw = command.yawRad!;
    const hoopZ = player.team === "blue" ? -BASKETBALL_HOOP_DISTANCE_M : BASKETBALL_HOOP_DISTANCE_M;
    const rangeM = Math.hypot(player.x, player.z - hoopZ);
    const idealMs = basketballTargetChargeMs(rangeM, elevation);
    const speed = basketballChargeSpeedMps(
      idealMs !== undefined && Math.abs(chargedMs - idealMs) <= BASKETBALL_TIMING_ASSIST_MS ? idealMs : chargedMs,
    );
    dropBasketball(state);
    ball.mode = "shot";
    ball.atMs = nowMs;
    state.releasedAtMs = nowMs;
    ball.position = { x: player.x, y: BALL_RELEASE_HEIGHT_M, z: player.z };
    ball.velocity = {
      x: Math.sin(yaw) * Math.cos(elevation) * speed,
      y: Math.sin(elevation) * speed,
      z: -Math.cos(yaw) * Math.cos(elevation) * speed,
    };
    state.shotBySessionId = player.sessionId;
    state.shotTeam = player.team;
    state.shotPoints = rangeM >= BASKETBALL_THREE_POINT_DISTANCE_M ? 3 : 2;
    animate("shoot");
    return true;
  }
  return false;
}
export function stepBasketball(
  state: BasketballState,
  people: readonly BasketballPerson[],
  nowMs: number,
): { scorer?: string; points?: number } {
  const ball = state.ball,
    dt = Math.min(0.25, Math.max(0, (nowMs - ball.atMs) / 1000));
  ball.atMs = nowMs;
  for (const [sessionId, action] of Object.entries(state.actions ?? {})) {
    if (nowMs - action.startedAtMs >= Math.max(BASKETBALL_ACTION_DURATION_MS[action.kind], BASKETBALL_BLOCK_COOLDOWN_MS))
      delete state.actions![sessionId];
  }
  if (state.chargeStartedAtMs !== undefined && nowMs - state.chargeStartedAtMs > BASKETBALL_CHARGE_TIMEOUT_MS) {
    state.chargingSessionId = undefined;
    state.chargeStartedAtMs = undefined;
  }
  if (state.winnerTeam) return {};
  const owner = people.find((p) => p.sessionId === ball.ownerSessionId);
  if (owner && insideBasketballCourt(owner)) {
    ball.position = { x: owner.x, y: 0.35 + Math.abs(Math.sin(nowMs / 130)) * 0.65, z: owner.z };
    return {};
  }
  if (ball.ownerSessionId) {
    dropBasketball(state);
    if (owner && !insideBasketballCourt(owner)) ball.position = { x: 0, y: BALL_RADIUS_M, z: 0 };
  }
  for (let elapsed = 0; elapsed < dt; ) {
    const step = Math.min(SIMULATION_MAX_STEP_S, dt - elapsed);
    elapsed += step;
    const before = { ...ball.position };
    ball.position.x += ball.velocity.x * step;
    ball.position.z += ball.velocity.z * step;
    ball.position.y += ball.velocity.y * step - (GRAVITY_MPS2 * step * step) / 2;
    ball.velocity.y -= GRAVITY_MPS2 * step;
    // A nearby teammate or interceptor can catch a chest pass before the loose-ball delay.
    if (ball.mode === "pass" && ball.position.y <= BALL_RELEASE_HEIGHT_M) {
      let catcher: BasketballPerson | undefined;
      let nearestM = PASS_CATCH_REACH_M;
      for (const person of people) {
        if (person.sessionId === state.releasedBySessionId || !insideBasketballCourt(person)) continue;
        const distanceM = Math.hypot(person.x - ball.position.x, person.z - ball.position.z);
        if (distanceM <= nearestM) {
          catcher = person;
          nearestM = distanceM;
        }
      }
      if (catcher) {
        hold(state, catcher);
        return {};
      }
    }
    for (const defender of people) {
      const action = state.actions?.[defender.sessionId];
      if (ball.mode !== "shot" || !state.shotTeam || defender.team === state.shotTeam ||
          action?.kind !== "block") continue;
      const stepStartedAtMs = nowMs - (dt - elapsed + step) * 1000;
      const stepDurationMs = step * 1000;
      const activeFrom = Math.max(0, (action.startedAtMs - stepStartedAtMs) / stepDurationMs);
      const activeUntil = Math.min(1, (action.startedAtMs + BASKETBALL_ACTION_DURATION_MS.block - stepStartedAtMs) / stepDurationMs);
      if (activeFrom >= activeUntil) continue;
      const dx = ball.position.x - before.x, dz = ball.position.z - before.z;
      const lengthSq = dx * dx + dz * dz;
      const t = lengthSq ? Math.max(activeFrom, Math.min(activeUntil, ((defender.x - before.x) * dx + (defender.z - before.z) * dz) / lengthSq)) : activeFrom;
      const contactAtMs = stepStartedAtMs + t * stepDurationMs;
      const elapsedMs = contactAtMs - action.startedAtMs;
      if (elapsedMs >= BASKETBALL_ACTION_DURATION_MS.block) continue;
      const x = before.x + dx * t, z = before.z + dz * t;
      const y = before.y + (ball.position.y - before.y) * t;
      const reachY = BASKETBALL_BLOCK_HEIGHT_M + BASKETBALL_BLOCK_JUMP_HEIGHT_M * Math.sin(Math.PI * elapsedMs / BASKETBALL_ACTION_DURATION_MS.block);
      if (Math.hypot(x - defender.x, z - defender.z) > BASKETBALL_BLOCK_REACH_M || y < reachY - 1 || y > reachY + BALL_RADIUS_M) continue;
      const speedMps = Math.hypot(ball.velocity.x, ball.velocity.z);
      const awayX = before.x - defender.x, awayZ = before.z - defender.z;
      const awayM = Math.hypot(awayX, awayZ);
      ball.position = { x, y, z };
      ball.velocity = {
        x: awayM > 0.01 ? awayX / awayM * speedMps * 0.65 : -ball.velocity.x * 0.65,
        y: -2,
        z: awayM > 0.01 ? awayZ / awayM * speedMps * 0.65 : -ball.velocity.z * 0.65,
      };
      ball.mode = "loose";
      state.shotTeam = undefined;
      state.shotBySessionId = undefined;
      state.shotPoints = undefined;
      state.releasedBySessionId = undefined;
      state.chargingSessionId = undefined;
      state.chargeStartedAtMs = undefined;
      state.releasedAtMs = contactAtMs;
      break;
    }
    const side = Math.sign(ball.velocity.z);
    const contactZ = BASKETBALL_HOOP_DISTANCE_M + BACKBOARD_OFFSET_M - BALL_RADIUS_M;
    if (side * before.z < contactZ && side * ball.position.z >= contactZ) {
      const t = (side * contactZ - before.z) / (ball.position.z - before.z);
      const hitX = before.x + (ball.position.x - before.x) * t;
      const hitY = before.y + (ball.position.y - before.y) * t;
      if (Math.abs(hitX) <= BACKBOARD_HALF_WIDTH_M + BALL_RADIUS_M &&
          hitY >= BASKETBALL_HOOP_HEIGHT_M - 0.25 - BALL_RADIUS_M &&
          hitY <= BASKETBALL_HOOP_HEIGHT_M + 1 + BALL_RADIUS_M) {
        ball.position.z = side * contactZ - (ball.position.z - side * contactZ) * BACKBOARD_RESTITUTION;
        ball.velocity.z *= -BACKBOARD_RESTITUTION;
      }
    }
    if (
      state.shotTeam &&
      ball.mode === "shot" &&
      before.y >= BASKETBALL_HOOP_HEIGHT_M &&
      ball.position.y <= BASKETBALL_HOOP_HEIGHT_M &&
      ball.velocity.y < 0
    ) {
      const t = (before.y - BASKETBALL_HOOP_HEIGHT_M) / (before.y - ball.position.y);
      const x = before.x + (ball.position.x - before.x) * t,
        z = before.z + (ball.position.z - before.z) * t;
      const hoop = state.shotTeam === "blue" ? -BASKETBALL_HOOP_DISTANCE_M : BASKETBALL_HOOP_DISTANCE_M;
      if (Math.hypot(x, z - hoop) <= BASKETBALL_HOOP_RADIUS_M) {
        const scorer = state.shotBySessionId,
          points = state.shotPoints ?? 2;
        state.scores[state.shotTeam] += points;
        if (state.scores[state.shotTeam] >= BASKETBALL_TARGET_POINTS) state.winnerTeam = state.shotTeam;
        state.shotTeam = undefined;
        state.shotBySessionId = undefined;
        ball.mode = "loose";
        // The net slows a made basket. Keep it visible under the hoop for the next pickup.
        ball.position = { x: 0, y: BASKETBALL_HOOP_HEIGHT_M - BALL_RADIUS_M, z: hoop };
        ball.velocity = { x: 0, y: -2, z: 0 };
        state.releasedAtMs = nowMs;
        return { scorer, points };
      }
    }
    if (ball.position.y < BALL_RADIUS_M) {
      ball.position.y = BALL_RADIUS_M;
      ball.velocity.y = Math.abs(ball.velocity.y) * BOUNCE_RESTITUTION;
      if (ball.velocity.y < 0.5) ball.velocity.y = 0;
      ball.velocity.x *= Math.exp(-GROUND_DAMPING_PER_S * step);
      ball.velocity.z *= Math.exp(-GROUND_DAMPING_PER_S * step);
    }
    if (!insideBasketballCourt(ball.position)) {
      ball.position = { x: 0, y: BALL_RADIUS_M, z: 0 };
      ball.velocity = { x: 0, y: 0, z: 0 };
      ball.mode = "loose";
      state.shotTeam = undefined;
      state.releasedAtMs = nowMs;
    }
  }
  if (nowMs - state.releasedAtMs >= PICKUP_DELAY_MS && ball.position.y <= BALL_RELEASE_HEIGHT_M) {
    const near = people
      .filter(
        (p) =>
          !(ball.mode === "pass" && p.sessionId === state.releasedBySessionId) &&
          insideBasketballCourt(p) &&
          Math.hypot(p.x - ball.position.x, p.z - ball.position.z) <= BASKETBALL_PICKUP_REACH_M,
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - ball.position.x, a.z - ball.position.z) -
          Math.hypot(b.x - ball.position.x, b.z - ball.position.z),
      )[0];
    if (near) hold(state, near);
  }
  return {};
}
