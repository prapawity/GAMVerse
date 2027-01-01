import type { ActivityVector } from './activities.js';
export const FOOTBALL_WIDTH_M = 18, FOOTBALL_DEPTH_M = 28;
export const FOOTBALL_GOAL_Z_M = 13, FOOTBALL_GOAL_WIDTH_M = 5, FOOTBALL_GOAL_HEIGHT_M = 2.4;
export const FOOTBALL_BALL_RADIUS_M = 0.18, FOOTBALL_BALL_Y_M = 0.24;
export const FOOTBALL_TEAM_SIZE = 3, FOOTBALL_TARGET_GOALS = 3;
export const FOOTBALL_PICKUP_REACH_M = 1.8, FOOTBALL_STEAL_REACH_M = 1.6;
export const FOOTBALL_SNAPSHOT_INTERVAL_MS = 100;
export const FOOTBALL_ACTION_DURATION_MS = { pass: 500, shoot: 700, steal: 500 } as const;
const ACTION_COOLDOWN_MS = 300, STEAL_COOLDOWN_MS = 1000, KICKOFF_DELAY_MS = 1500;
const COLLECTION_DELAY_MS = 220, AUTO_PICKUP_REACH_M = 1.1, DRIBBLE_OFFSET_M = 0.7;
const SHOT_SPEED_MPS = 9, PASS_SPEED_MPS = 6.5, DECELERATION_MPS2 = 0.35;
const STOP_SPEED_MPS = 0.18, MAX_STEP_S = 0.02, MAX_TICK_S = 0.25, RAIL_RESTITUTION = 0.55;
type Team = 'blue' | 'orange';
export type FootballPerson = {
    sessionId: string;
    x: number;
    z: number;
    rotation: number;
    team: Team;
};
export type FootballState = {
    ball: {
        position: ActivityVector;
        velocity: ActivityVector;
        ownerSessionId?: string;
        atMs: number;
    };
    scores: Record<Team, number>;
    actions: Record<string, {
        kind: keyof typeof FOOTBALL_ACTION_DURATION_MS;
        startedAtMs: number;
    }>;
    kickoffReadyAtMs: number;
    winnerTeam?: Team;
    lastKickSessionId?: string;
    lastKickAtMs?: number;
};
const zero = (): ActivityVector => ({ x: 0, y: 0, z: 0 });
export const insideFootballPitch = (p: {
    x: number;
    z: number;
}, marginM = 0) => Math.abs(p.x) <= FOOTBALL_WIDTH_M / 2 + marginM && Math.abs(p.z) <= FOOTBALL_DEPTH_M / 2 + marginM;
export function footballTeam(people: readonly {
    team?: Team;
}[]): Team | undefined { const blue = people.filter(p => p.team === 'blue').length, orange = people.filter(p => p.team === 'orange').length; return blue >= FOOTBALL_TEAM_SIZE && orange >= FOOTBALL_TEAM_SIZE ? undefined : blue <= orange && blue < FOOTBALL_TEAM_SIZE ? 'blue' : 'orange'; }
export function createFootballState(nowMs: number): FootballState { return { ball: { position: { x: 0, y: FOOTBALL_BALL_Y_M, z: 0 }, velocity: zero(), atMs: nowMs }, scores: { blue: 0, orange: 0 }, actions: {}, kickoffReadyAtMs: nowMs }; }
export function dropFootball(game: FootballState) { delete game.ball.ownerSessionId; game.ball.velocity = zero(); }
export function footballAction(game: FootballState, people: readonly FootballPerson[], id: string, action: string, nowMs: number, targetSessionId?: string) {
    const actor = people.find(p => p.sessionId === id);
    if (!actor || !insideFootballPitch(actor) || game.winnerTeam || nowMs < game.kickoffReadyAtMs)
        return false;
    const ball = game.ball, owner = people.find(p => p.sessionId === ball.ownerSessionId), last = game.actions[id];
    if (last && nowMs - last.startedAtMs < (action === 'steal' && last.kind === 'steal' ? STEAL_COOLDOWN_MS : ACTION_COOLDOWN_MS))
        return false;
    if (action === 'pickup' && !ball.ownerSessionId) {
        if (Math.hypot(actor.x - ball.position.x, actor.z - ball.position.z) > FOOTBALL_PICKUP_REACH_M || nowMs - (game.lastKickAtMs ?? -Infinity) < COLLECTION_DELAY_MS)
            return false;
        ball.ownerSessionId = id;
        ball.velocity = zero();
        ball.atMs = nowMs;
        return true;
    }
    if (action === 'steal') {
        if (!owner || owner.team === actor.team || Math.hypot(actor.x - owner.x, actor.z - owner.z) > FOOTBALL_STEAL_REACH_M)
            return false;
        ball.ownerSessionId = id;
        ball.velocity = zero();
        game.actions[id] = { kind: 'steal', startedAtMs: nowMs };
        ball.atMs = nowMs;
        return true;
    }
    if (ball.ownerSessionId !== id || (action !== 'pass' && action !== 'shoot'))
        return false;
    let target: {
        x: number;
        z: number;
    };
    if (action === 'pass') {
        const teammates = people.filter(p => p.team === actor.team && p.sessionId !== id && insideFootballPitch(p)).sort((a, b) => Math.hypot(a.x - actor.x, a.z - actor.z) - Math.hypot(b.x - actor.x, b.z - actor.z));
        const receiver = targetSessionId ? teammates.find(p => p.sessionId === targetSessionId) : teammates[0];
        if (!receiver)
            return false;
        target = receiver;
    }
    else
        target = { x: 0, z: actor.team === 'blue' ? -FOOTBALL_GOAL_Z_M : FOOTBALL_GOAL_Z_M };
    const dx = target.x - actor.x, dz = target.z - actor.z, length = Math.hypot(dx, dz);
    if (length < 0.1)
        return false;
    ball.position = { x: actor.x, y: FOOTBALL_BALL_Y_M, z: actor.z };
    ball.velocity = { x: dx / length * (action === 'shoot' ? SHOT_SPEED_MPS : PASS_SPEED_MPS), y: 0, z: dz / length * (action === 'shoot' ? SHOT_SPEED_MPS : PASS_SPEED_MPS) };
    delete ball.ownerSessionId;
    ball.atMs = nowMs;
    game.lastKickAtMs = nowMs;
    game.lastKickSessionId = id;
    game.actions[id] = { kind: action, startedAtMs: nowMs };
    return true;
}
export function stepFootball(game: FootballState, people: readonly FootballPerson[], nowMs: number) {
    if (game.winnerTeam)
        return false;
    const ball = game.ball, owner = people.find(p => p.sessionId === ball.ownerSessionId);
    if (ball.ownerSessionId) {
        if (!owner || !insideFootballPitch(owner)) {
            dropFootball(game);
            return true;
        }
        ball.position = { x: Math.max(-FOOTBALL_WIDTH_M / 2 + FOOTBALL_BALL_RADIUS_M, Math.min(FOOTBALL_WIDTH_M / 2 - FOOTBALL_BALL_RADIUS_M, owner.x + Math.sin(owner.rotation) * DRIBBLE_OFFSET_M)), y: FOOTBALL_BALL_Y_M, z: Math.max(-FOOTBALL_GOAL_Z_M + .4, Math.min(FOOTBALL_GOAL_Z_M - .4, owner.z + Math.cos(owner.rotation) * DRIBBLE_OFFSET_M)) };
        ball.atMs = nowMs;
        return true;
    }
    let remaining = Math.min(MAX_TICK_S, Math.max(0, (nowMs - ball.atMs) / 1000));
    ball.atMs = nowMs;
    while (remaining > 0) {
        const dt = Math.min(remaining, MAX_STEP_S);
        remaining -= dt;
        const previous = { ...ball.position };
        const speed = Math.hypot(ball.velocity.x, ball.velocity.z);
        const ratio = speed > STOP_SPEED_MPS ? Math.max(0, speed - DECELERATION_MPS2 * dt) / speed : 0;
        ball.position.x += ball.velocity.x * dt;
        ball.position.z += ball.velocity.z * dt;
        ball.velocity.x *= ratio;
        ball.velocity.z *= ratio;
        if (Math.abs(ball.position.z) >= FOOTBALL_GOAL_Z_M && Math.abs(previous.z) < FOOTBALL_GOAL_Z_M) {
            const plane = Math.sign(ball.position.z) * FOOTBALL_GOAL_Z_M, t = (plane - previous.z) / (ball.position.z - previous.z), x = previous.x + (ball.position.x - previous.x) * t;
            if (Math.abs(x) <= FOOTBALL_GOAL_WIDTH_M / 2 - FOOTBALL_BALL_RADIUS_M) {
                const team: Team = plane < 0 ? 'blue' : 'orange';
                game.scores[team]++;
                if (game.scores[team] >= FOOTBALL_TARGET_GOALS)
                    game.winnerTeam = team;
                ball.position = { x: 0, y: FOOTBALL_BALL_Y_M, z: 0 };
                ball.velocity = zero();
                game.kickoffReadyAtMs = nowMs + KICKOFF_DELAY_MS;
                delete game.lastKickSessionId;
                return true;
            }
        }
        for (const [axis, half] of [['x', FOOTBALL_WIDTH_M / 2], ['z', FOOTBALL_DEPTH_M / 2]] as const) {
            const limit = half - FOOTBALL_BALL_RADIUS_M;
            if (Math.abs(ball.position[axis]) > limit) {
                ball.position[axis] = Math.sign(ball.position[axis]) * limit;
                ball.velocity[axis] *= -RAIL_RESTITUTION;
            }
        }
        if (game.lastKickSessionId && nowMs >= game.kickoffReadyAtMs && nowMs - (game.lastKickAtMs ?? -Infinity) >= COLLECTION_DELAY_MS) {
            const receiver = people.find(p => p.sessionId !== game.lastKickSessionId && insideFootballPitch(p) && Math.hypot(p.x - ball.position.x, p.z - ball.position.z) <= AUTO_PICKUP_REACH_M);
            if (receiver) {
                ball.ownerSessionId = receiver.sessionId;
                ball.velocity = zero();
                return true;
            }
        }
    }
    return Math.hypot(ball.velocity.x, ball.velocity.z) > 0;
}
