import test from 'node:test';
import assert from 'node:assert/strict';
import { createFootballState, footballAction, stepFootball, footballTeam, FOOTBALL_TARGET_GOALS, type FootballPerson } from './football.js';
const people: FootballPerson[] = [{ sessionId: 'a', x: 0, z: 0, rotation: 0, team: 'blue' }, { sessionId: 'b', x: 3, z: 1, rotation: 0, team: 'orange' }, { sessionId: 'c', x: 3, z: 0, rotation: 0, team: 'blue' }];
test('football passes to teammate, steals nearby, and scores the attacking goal', () => {
    const g = createFootballState(0);
    assert(footballAction(g, people, 'a', 'pickup', 0));
    assert.equal(g.ball.ownerSessionId, 'a');
    assert(footballAction(g, people, 'a', 'pass', 400));
    for (let t = 450; t < 1200; t += 50)
        stepFootball(g, people, t);
    assert.equal(g.ball.ownerSessionId, 'c');
    assert(footballAction(g, people, 'b', 'steal', 1300));
    assert.equal(g.ball.ownerSessionId, 'b');
    assert(footballAction(g, people, 'b', 'shoot', 1700));
    for (let t = 1750; t < 4000; t += 50)
        stepFootball(g, people, t);
    assert.equal(g.scores.orange, 1);
    assert.equal(g.ball.ownerSessionId, undefined);
    assert.equal(g.ball.position.z, 0);
});
test('football denies remote pickups, spectator shots, team steals and repeat actions', () => {
    const g = createFootballState(0);
    assert.equal(footballAction(g, people, 'outsider', 'shoot', 0), false);
    assert.equal(footballAction(g, people, 'c', 'pickup', 0), false);
    assert(footballAction(g, people, 'a', 'pickup', 0));
    assert.equal(footballAction(g, people, 'c', 'steal', 500), false);
    assert(footballAction(g, people, 'a', 'shoot', 400));
    assert.equal(footballAction(g, people, 'a', 'shoot', 500), false);
});
test('teams cap at three and a match finishes at the goal target', () => {
    const roster = Array.from({ length: 6 }, (_, i) => ({ team: i % 2 ? 'orange' as const : 'blue' as const }));
    assert.equal(footballTeam(roster), undefined);
    const g = createFootballState(0);
    g.scores.blue = FOOTBALL_TARGET_GOALS - 1;
    g.ball.position = { x: 0, y: .2, z: -12 };
    g.ball.velocity = { x: 0, y: 0, z: -5 };
    g.ball.atMs = 0;
    for (let t = 50; t < 500; t += 50)
        stepFootball(g, [], t);
    assert.equal(g.winnerTeam, 'blue');
});
test('football dribble stays in the real movement direction and kickoff waits for pickup', () => { const g = createFootballState(0); stepFootball(g, people, 100); assert.equal(g.ball.ownerSessionId, undefined); assert(footballAction(g, people, 'a', 'pickup', 100)); stepFootball(g, people, 150); assert(g.ball.position.z > people[0].z); people[0].rotation = Math.PI / 2; stepFootball(g, people, 200); assert(g.ball.position.x > people[0].x); people[0].rotation = 0; });
