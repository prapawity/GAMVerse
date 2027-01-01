import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { decoration, startOfficeServer } from './officeServer.js';
import type { ActivityState } from '@gammyverse/shared';
const fixture = await startOfficeServer();
after(() => fixture.stop());
for (const line of ['colyseus', 'office-v1'] as const)
    test(`${line}: football broadcasts an authenticated goal and both teams receive the score`, { timeout: 30000 }, async (t) => {
        const original = { ...decoration };
        t.after(() => Object.assign(decoration, original));
        Object.assign(decoration, { asset: 'activity-football', x: -10, z: 0, rotation: 0, width: 18, depth: 28, collision: false });
        const office = fixture.office(t, line);
        await office.moveDecoration();
        const a = await office.join('footballA', { x: -10, z: 0 }), b = await office.join('footballB', { x: -7, z: 1 });
        a.send('activity-command', { propId: decoration.id, action: 'join' });
        await a.message<ActivityState>('activity-state', s => s.activities.some(g => g.kind === 'football' && g.players.length === 1));
        b.send('activity-command', { propId: decoration.id, action: 'join' });
        await a.message<ActivityState>('activity-state', s => s.activities.some(g => g.kind === 'football' && g.players.length === 2));
        await new Promise(r => setTimeout(r, 150));
        a.send('activity-command', { propId: decoration.id, action: 'pickup' });
        await a.message<ActivityState>('activity-state', s => s.activities.some(g => g.football?.ball.ownerSessionId === a.id));
        await new Promise(r => setTimeout(r, 350));
        a.send('activity-command', { propId: decoration.id, action: 'shoot' });
        for (const p of [a, b]) {
            const state = await p.message<ActivityState>('activity-state', s => s.activities.some(g => g.football?.scores.blue === 1));
            assert.equal(state.activities[0].football?.scores.orange, 0);
        }
    });
