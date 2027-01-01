import { FOOTBALL_ACTION_DURATION_MS, type ActivitySnapshot } from "@gammyverse/shared";
type Football = NonNullable<ActivitySnapshot["football"]>;
const EXTRAPOLATION_MAX_S = 0.075;
const DRIBBLE_PERIOD_MS = 520;
const DRIBBLE_SWING_RAD = 0.24;
const KICK_SWING_RAD = 1.05;
const SHIN_BEND_RAD = 0.36;
const TACKLE_REACH_M = 0.48, KICK_REACH_M = 0.32;
export function footballDisplayPosition(ball: Football["ball"], nowMs: number) {
    const seconds = ball.ownerSessionId ? 0 : Math.min(EXTRAPOLATION_MAX_S, Math.max(0, (nowMs - ball.atMs) / 1000));
    return {
        x: ball.position.x + ball.velocity.x * seconds,
        y: ball.position.y + ball.velocity.y * seconds,
        z: ball.position.z + ball.velocity.z * seconds,
    };
}
/** Bone rotations and foot reach share the authoritative action clock in every view. */
export function footballPose(game: Football, sessionId: string, nowMs: number) {
    const action = game.actions[sessionId];
    const elapsedMs = action ? nowMs - action.startedAtMs : Infinity;
    const durationMs = action ? FOOTBALL_ACTION_DURATION_MS[action.kind] : 1;
    const active = elapsedMs >= 0 && elapsedMs < durationMs;
    const progress = active ? elapsedMs / durationMs : 0;
    const swing = active ? Math.sin(progress * Math.PI) : 0;
    const dribble = game.ball.ownerSessionId === sessionId;
    const tap = dribble ? Math.sin(nowMs / DRIBBLE_PERIOD_MS * Math.PI * 2) : 0;
    return {
        active,
        dribble,
        rightLegRad: -swing * KICK_SWING_RAD - Math.max(0, tap) * DRIBBLE_SWING_RAD,
        leftLegRad: Math.max(0, -tap) * DRIBBLE_SWING_RAD,
        shinRad: swing * SHIN_BEND_RAD,
        reachM: swing * (action?.kind === "steal" ? TACKLE_REACH_M : KICK_REACH_M),
    };
}
