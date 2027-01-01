import { TENNIS_ACTION_DURATION_MS, BADMINTON_ACTION_DURATION_MS, PINGPONG_ACTION_DURATION_MS, BASKETBALL_ACTION_DURATION_MS, type ActivitySnapshot } from "@gammyverse/shared";
import { GOLF_SWING_DURATION_MS } from "../activities/golfVisual";
import { DRIBBLE_PERIOD_MS } from "../activities/basketballPose";
import { handPair, type HandPair } from "./handPose";

const BALL_HAND_Y_M = -0.43, BALL_GATHER_Y_M = -0.46, BALL_DRIBBLE_DROP_M = 0.48, SHOT_RAISE_M = 0.58;
const GATHER_DURATION_MS = 500;
export type SportsHandPose = { hands: HandPair; equipment: "racket" | "paddle" | "putter" | "ball" | null; swingRad: number };

/** Samples authoritative sports actions using the server clock. Coordinates are before HANDS_SCALE. */
export function sportsHandPose(state: ActivitySnapshot | undefined, sessionId: string | null, nowMs: number, still = false): SportsHandPose | undefined {
  if (!state || !sessionId || !state.players.some(player => player.sessionId === sessionId)) return undefined;
  const hands = handPair({ motion: "stand" }, 0, true);
  if (state.kind === "golf") {
    const at = state.golf?.balls[sessionId]?.lastPuttAtMs;
    const elapsedMs = at === undefined ? Infinity : nowMs - at;
    const swing = elapsedMs >= 0 && elapsedMs < GOLF_SWING_DURATION_MS ? Math.sin(elapsedMs / GOLF_SWING_DURATION_MS * Math.PI) : 0;
    hands.right = { x: .22, y: -.58, z: -1.12, lift: 130, turn: 4, tilt: -8 + swing * 24 };
    hands.left = { ...hands.right, x: -.1, turn: -4 };
    return { hands, equipment: "putter", swingRad: -.4 + swing * .8 };
  }
  if (state.kind === "tennis" || state.kind === "badminton" || state.kind === "pingpong") {
    const action = (state.tennis ?? state.pingpong ?? state.badminton)?.actions[sessionId], elapsedMs = action ? nowMs - action.startedAtMs : Infinity;
    const durationMs = state.kind === "tennis" ? TENNIS_ACTION_DURATION_MS : state.kind === "pingpong" ? PINGPONG_ACTION_DURATION_MS : BADMINTON_ACTION_DURATION_MS;
    const swing = elapsedMs >= 0 && elapsedMs < durationMs ? Math.sin(elapsedMs / durationMs * Math.PI) : 0;
    hands.right = { x: 0.48 - swing * 0.45, y: -0.44 + swing * 0.38, z: -1.02 - swing * 0.15, lift: 128 + swing * 35, turn: 12 - swing * 30, tilt: -12 + swing * 42 };
    if (action?.kind === "serve") hands.left = { x: -.25, y: -.45 + swing * .45, z: -1.12, lift: 140 + swing * 30, turn: -5, tilt: 0 };
    return { hands, equipment: state.kind === "pingpong" ? "paddle" : "racket", swingRad: -swing * (action?.kind === "serve" ? 2 : action?.kind === "smash" ? 1.8 : 1.2) };
  }
  const game = state.basketball;
  if (state.kind !== "basketball" || !game) return undefined;
  const ownsBall = game.ball.ownerSessionId === sessionId, charging = game.chargingSessionId === sessionId;
  const action = game.actions?.[sessionId], elapsedMs = action ? nowMs - action.startedAtMs : Infinity;
  const progress = action && elapsedMs >= 0 && elapsedMs < BASKETBALL_ACTION_DURATION_MS[action.kind] ? Math.sin(elapsedMs / BASKETBALL_ACTION_DURATION_MS[action.kind] * Math.PI) : 0;
  const dribble = still ? 0 : (1 - Math.cos(nowMs / DRIBBLE_PERIOD_MS * Math.PI * 2)) / 2;
  const gather = charging ? Math.min(1, Math.max(0, (nowMs - (game.chargeStartedAtMs ?? nowMs)) / GATHER_DURATION_MS)) : 0;
  const raise = !charging && (action?.kind === "shoot" || action?.kind === "block") ? progress : 0;
  const forward = action?.kind === "pass" || action?.kind === "steal" ? progress : 0;
  hands.right = { x: charging ? 0.18 : 0.43 - forward * 0.15, y: charging ? BALL_GATHER_Y_M : BALL_HAND_Y_M - (ownsBall ? dribble * BALL_DRIBBLE_DROP_M : 0) + raise * SHOT_RAISE_M, z: -1.03 - forward * 0.3, lift: 118 + raise * 55 + gather * 14, turn: 8, tilt: raise * 15 };
  if (charging || raise > 0) hands.left = { ...hands.right, x: -hands.right.x, turn: -hands.right.turn, tilt: -hands.right.tilt };
  return { hands, equipment: ownsBall ? "ball" : null, swingRad: 0 };
}
