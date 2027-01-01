import type { ActivitySnapshot, RoomLayoutProp } from "@gammyverse/shared";
import { footballDisplayPosition, footballPose } from "../activities/footballVisual";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";
const MARKER_RADIUS_M = 0.43, BALL_RADIUS_PX = 5, KICK_REACH_PX = 12;
type Person = {
    x: number;
    z: number;
    rotation: number;
};
/** Team rings and the extended boot read through overhead sprites during every stroke. */
export function drawMap2dFootball(ctx: CanvasRenderingContext2D, p: Map2dProjection, props: readonly RoomLayoutProp[], states: readonly ActivitySnapshot[], nowMs: number, people: ReadonlyMap<string, Person> = new Map(), localId: string | null = null) {
    for (const state of states) {
        const game = state.football, prop = game && props.find(q => q.id === state.propId);
        if (!game || !prop)
            continue;
        const c = Math.cos(prop.rotation), s = Math.sin(prop.rotation);
        const point = footballDisplayPosition(game.ball, nowMs);
        const shown = worldToScreen(p, { x: prop.x + c * point.x + s * point.z, z: prop.z - s * point.x + c * point.z }, point.y);
        ctx.save();
        for (const player of state.players) {
            const person = people.get(player.sessionId);
            if (!person)
                continue;
            const q = worldToScreen(p, person, 0.09), pose = footballPose(game, player.sessionId, nowMs);
            ctx.strokeStyle = player.team === 'orange' ? '#ff923d' : '#387dff';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(q.x, q.y, p.pxPerM * MARKER_RADIUS_M, p.pxPerM * MARKER_RADIUS_M * .7, 0, 0, Math.PI * 2);
            ctx.stroke();
            if (player.sessionId === localId) {
                ctx.strokeStyle = "#fffdef";
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(q.x, q.y, p.pxPerM * .55, p.pxPerM * .55 * .7, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            if (game.ball.ownerSessionId === player.sessionId) {
                const top = worldToScreen(p, person, 2.1);
                ctx.fillStyle = "#ffda50";
                ctx.strokeStyle = "#182832";
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(top.x - 7, top.y - 7);
                ctx.lineTo(top.x + 7, top.y - 7);
                ctx.lineTo(top.x, top.y + 5);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }
            if (pose.active || pose.dribble) {
                const reach = KICK_REACH_PX * (pose.active ? pose.reachM / .32 : Math.max(.2, Math.abs(pose.rightLegRad)));
                const dx = Math.sin(person.rotation) * reach, dz = Math.cos(person.rotation) * reach;
                ctx.strokeStyle = '#182e3d';
                ctx.lineWidth = 6;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(q.x + 3, q.y);
                ctx.lineTo(q.x + 3 + dx, q.y + dz);
                ctx.stroke();
            }
        }
        ctx.fillStyle = '#fffdef';
        ctx.strokeStyle = '#142c37';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(shown.x, shown.y, BALL_RADIUS_PX, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#182832";
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
            const angle = i / 5 * Math.PI * 2 - Math.PI / 2;
            const x = shown.x + Math.cos(angle) * BALL_RADIUS_PX * .5;
            const y = shown.y + Math.sin(angle) * BALL_RADIUS_PX * .5;
            if (i === 0)
                ctx.moveTo(x, y);
            else
                ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
}
