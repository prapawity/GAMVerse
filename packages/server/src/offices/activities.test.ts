import test from "node:test";
import assert from "node:assert/strict";
import { OfficeActivities } from "./activities.js";
import type { ActivitySnapshot, RoomLayoutProp } from "@gammyverse/shared";
function fixture(kind = "chess") {
  let now = 10_000;
  const messages: { event: string; payload: any }[] = [];
  const players = new Map([
    ["a", { x: 0, z: 0, name: "Alice" }],
    ["b", { x: 0, z: 0, name: "Bob" }],
  ]);
  const props: RoomLayoutProp[] = [
    { id: "game", asset: `activity-${kind}`, x: 0, z: 0, rotation: 0, collision: false, width: 6, depth: 24 },
  ];
  const flags = { activityRace: true, activityChess: true, activityBasketball: true, activityBadminton: true, activityKart: true, activityTennis: true, activityFootball: true, activityGolf: true, activityPingpong: true };
  const game = new OfficeActivities(
    {
      onMessage() {},
      broadcast(event, payload) {
        messages.push({ event, payload });
      },
    },
    { props: () => props, person: (id) => players.get(id), features: async () => flags, now: () => now },
  );
  const command = async (id: string, action: string, extra = {}) => {
    now += 200;
    await game.command(
      {
        sessionId: id,
        send(event, payload) {
          messages.push({ event, payload });
        },
      },
      { propId: "game", action, ...extra },
    );
  };
  const state = () => game.snapshot().activities[0] as ActivitySnapshot;
  return {
    game,
    players,
    props,
    flags,
    messages,
    command,
    state,
    advance: (ms: number) => {
      now += ms;
      game.tick();
    },
  };
}
test("kart checks membership, host start, intent, synchronized laps and reset", async()=>{
 const f=fixture('kart');await f.command('outsider','join');assert.equal(f.game.snapshot().activities.length,0);
 await f.command('a','join');await f.command('a','start');assert.equal(f.state().phase,'waiting');
 await f.command('b','join');await f.command('b','start');assert.equal(f.state().phase,'waiting');
 await f.command('a','start');assert.equal(f.state().phase,'playing');
 f.players.set('c',{x:0,z:0,name:'Carol'});await f.command('c','join');assert.equal(f.state().players.length,2);
 const countdown=f.state().startedAtMs;await f.command('a','reset');assert.equal(f.state().startedAtMs,countdown);
 f.advance(3001);
 for(let i=0;i<350&&f.state().phase==='playing';i++){await f.command('a','drive',{throttle:1,steer:0,drift:i%20<10});await f.command('b','drive',{throttle:1,steer:0,drift:false});f.advance(50)}
 assert.equal(f.state().phase,'finished');assert.ok(f.state().winnerSessionId);assert.equal(f.state().kart?.racers.a?.lap,3);
 await f.command('b','reset');assert.equal(f.state().phase,'finished');await f.command('a','reset');assert.equal(f.state().phase,'playing');assert.equal(f.state().kart?.racers.a?.lap,0);
});
test("kart refuses remote placement and ends when the feature is disabled",async()=>{
 const f=fixture('kart');f.players.get('a')!.x=100;await f.command('a','join');assert.equal(f.game.snapshot().activities.length,0);
 f.players.get('a')!.x=0;await f.command('a','join');f.flags.activityKart=false;f.advance(2500);await new Promise(r=>setTimeout(r,0));assert.equal(f.game.snapshot().activities.length,0);
});
test("chess enforces membership, proximity, turn order and legal moves", async () => {
  const f = fixture();
  await f.command("outsider", "join");
  assert.equal(f.game.snapshot().activities.length, 0);
  f.players.get("a")!.x = 20;
  await f.command("a", "join");
  assert.equal(f.game.snapshot().activities.length, 0);
  f.players.get("a")!.x = 0;
  await f.command("a", "join");
  await f.command("b", "join");
  await f.command("a", "start");
  const fen = f.state().fen;
  await f.command("b", "move", { from: "e7", to: "e5" });
  assert.equal(f.state().fen, fen);
  await f.command("a", "move", { from: "e2", to: "e5" });
  assert.equal(f.state().fen, fen);
  await f.command("a", "move", { from: "e2", to: "e4" });
  assert.notEqual(f.state().fen, fen);
  await f.command("b", "leave");
  assert.equal(f.state().winnerSessionId, "a");
  assert.equal(f.state().phase, "finished");
});

test("badminton requires membership, two players, own half and feature availability", async () => {
  const f = fixture("badminton");
  await f.command("outsider", "join");
  assert.equal(f.game.snapshot().activities.length, 0);
  f.flags.activityBadminton = false;
  await f.command("a", "join");
  assert.equal(f.game.snapshot().activities.length, 0);
  f.flags.activityBadminton = true;
  f.players.get("a")!.z = 4;
  f.players.get("b")!.z = -4;
  await f.command("a", "join");
  await f.command("a", "hit");
  assert.equal(f.state().phase, "waiting");
  await f.command("b", "join");
  assert.equal(f.state().phase, "playing");
  assert.equal(f.state().badminton?.shuttle.position.z, 3.75);
  await f.command("b", "hit");
  assert.equal(f.state().badminton?.rally, false);
  await f.command("a", "hit");
  assert.equal(f.state().badminton?.rally, true);
  f.game.leave("b");
  assert.equal(f.state().phase, "finished");
  assert.equal(f.state().winnerSessionId, "a");
});
test("badminton buffers an early return briefly and cancels expired intent", async () => {
  for (const delayMs of [50, 600]) {
    const f = fixture("badminton");
    f.players.get("a")!.z = 4;
    f.players.get("b")!.z = -4;
    await f.command("a", "join");
    await f.command("b", "join");
    await f.command("a", "hit");
    const game = f.state().badminton!;
    game.shuttle.position = { x: 0, y: 2.5, z: -1 };
    game.shuttle.velocity = { x: 0, y: 0, z: 0 };
    await f.command("b", "hit");
    assert.equal(game.lastHitTeam, "blue");
    f.players.get("b")!.z = -3;
    f.advance(delayMs);
    assert.equal(game.lastHitTeam, delayMs < 500 ? "orange" : "blue");
    f.game.dispose();
  }
});
test("a host cannot erase a live chess match by restarting", async () => {
  const f = fixture();
  await f.command("a", "join");
  await f.command("b", "join");
  await f.command("a", "start");
  await f.command("a", "move", { from: "e2", to: "e4" });
  const position = f.state().fen;
  for (const action of ["reset", "start"]) {
    await f.command("a", action);
    assert.equal(f.state().fen, position);
    assert.equal(f.messages.at(-1)?.event, "activity-error");
  }
});
test("disabled feature denies join and moves and stops active sessions", async () => {
  const f = fixture();
  f.flags.activityChess = false;
  await f.command("a", "join");
  assert.equal(f.game.snapshot().activities.length, 0);
  f.flags.activityChess = true;
  await f.command("a", "join");
  await f.command("b", "join");
  await f.command("a", "start");
  const fen = f.state().fen;
  f.flags.activityChess = false;
  await f.command("a", "move", { from: "e2", to: "e4" });
  assert.equal(f.state().fen, fen);
  f.advance(2_001);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(f.game.snapshot().activities.length, 0);
});
test("race detects countdown false starts and authoritative finish crossing", async () => {
  const f = fixture("race");
  f.players.get("a")!.z = 9;
  await f.command("a", "join");
  await f.command("a", "start");
  f.players.get("a")!.z = 5;
  f.advance(100);
  assert.equal(f.state().phase, "waiting");
  f.players.get("a")!.z = 9;
  await f.command("a", "start");
  f.advance(3_100);
  f.players.get("a")!.z = 0;
  f.advance(2_000);
  f.players.get("a")!.z = -9.1;
  f.advance(2_000);
  assert.equal(f.state().phase, "finished");
  assert.equal(f.state().winnerSessionId, "a");
  f.players.get("a")!.z = 9;
  await f.command("a", "reset");
  f.advance(3_100);
  f.players.get("a")!.z = 0;
  f.advance(2_000);
  f.players.get("a")!.z = -9.1;
  f.advance(2_000);
  assert.equal(f.state().phase, "finished");
  assert.ok(f.state().players[0]!.finishedMs);
});
test("basketball enforces three per team, possession, steals, passes and departure", async () => {
  const f = fixture("basketball");
  for (const id of ["a", "b", "c", "d", "e", "f", "g"]) {
    f.players.set(id, { x: 0, z: 0, name: id });
    await f.command(id, "join");
  }
  assert.equal(f.state().players.length, 6);
  assert.equal(f.state().players.filter((p) => p.team === "blue").length, 3);
  assert.equal(f.state().players.filter((p) => p.team === "orange").length, 3);
  await f.command("a", "pickup");
  assert.equal(f.state().basketball?.ball.ownerSessionId, "a");
  await f.command("b", "release", { yawRad: 0, elevationRad: 1 });
  assert.equal(f.state().basketball?.ball.ownerSessionId, "a");
  await f.command("b", "steal");
  assert.equal(f.state().basketball?.ball.ownerSessionId, "b");
  await f.command("b", "pass", { targetSessionId: "a" });
  assert.equal(f.state().basketball?.ball.ownerSessionId, "b");
  for (const id of ["a", "c", "e", "f"]) f.players.get(id)!.z = 8;
  f.players.get("d")!.x = 3;
  await f.command("b", "pass", { targetSessionId: "d" });
  assert.equal(f.state().basketball?.ball.mode, "pass");
  for (let i = 0; i < 30; i++) f.advance(30);
  assert.equal(f.state().basketball?.ball.ownerSessionId, "d");
  await f.command("d", "leave");
  assert.equal(f.state().basketball?.ball.ownerSessionId, undefined);
});

test("basketball block actions require court membership and enforce a cooldown", async () => {
  const f = fixture("basketball");
  await f.command("a", "join");
  await f.command("outsider", "block");
  await f.command("b", "block");
  assert.deepEqual(f.state().basketball?.actions, {});
  await f.command("b", "join");
  f.players.get("b")!.x = 20;
  await f.command("b", "block");
  assert.deepEqual(f.state().basketball?.actions, {});
  f.players.get("b")!.x = 0;
  await f.command("b", "block");
  const first = f.state().basketball!.actions!.b!.startedAtMs;
  assert.equal(f.state().basketball!.actions!.b!.kind, "block");
  await f.command("b", "block");
  assert.equal(f.state().basketball!.actions!.b!.startedAtMs, first);
  f.advance(1200);
  await f.command("b", "block");
  assert.ok(f.state().basketball!.actions!.b!.startedAtMs > first);
  await f.command("b", "leave");
  assert.equal(f.state().basketball!.actions!.b, undefined);
});
test("rotated court uses real positions for ball pickup and dribbling", async () => {
  const f = fixture("basketball");
  f.props[0]!.rotation = Math.PI / 2;
  await f.command("a", "join");
  await f.command("a", "pickup");
  f.players.get("a")!.x = 4;
  f.advance(100);
  assert.ok(Math.abs(f.state().basketball!.ball.position.x) < 1e-8);
  assert.equal(f.state().basketball!.ball.position.z, 4);
  f.players.get("a")!.x = 20;
  f.advance(100);
  assert.equal(f.state().basketball!.ball.ownerSessionId, undefined);
});
test("moving an activity in the editor cancels its old match", async () => {
  const f = fixture();
  await f.command("a", "join");
  await f.command("b", "join");
  await f.command("a", "start");
  f.props[0]!.rotation = Math.PI / 2;
  f.advance(100);
  assert.equal(f.game.snapshot().activities.length, 0);
});

test("a winning basket is broadcast immediately between physics snapshots", async () => {
  const f = fixture("basketball");
  f.players.get("a")!.x = 4;
  await f.command("a", "join");
  f.advance(120);
  const state = f.state().basketball!;
  state.scores.blue = 9;
  state.shotTeam = "blue";
  state.shotPoints = 2;
  state.shotBySessionId = "a";
  state.ball.mode = "shot";
  state.ball.position = { x: 0, y: 3.06, z: -10 };
  state.ball.velocity = { x: 0, y: -2, z: 0 };
  f.messages.length = 0;
  f.advance(20);
  assert.equal(f.messages.at(-1)?.payload.activities[0].phase, "finished");
  assert.equal(state.winnerTeam, "blue");
  assert.equal(state.scores.blue, 11);
});

test("table tennis denies nonmembers and disabled play, assigns the joined end, and preserves point ownership", async () => {
  const f = fixture("pingpong");
  await f.command("outsider", "join");
  assert.equal(f.game.snapshot().activities.length, 0);
  f.flags.activityPingpong = false;
  await f.command("a", "join");
  assert.equal(f.game.snapshot().activities.length, 0);
  f.flags.activityPingpong = true;
  f.players.get("a")!.z = -3; f.players.get("b")!.z = 3;
  await f.command("a", "join"); await f.command("b", "join");
  assert.equal(f.state().players[0]!.team, "orange");
  assert.equal(f.state().pingpong!.servingTeam, "orange");
  await f.command("b", "hit");
  assert.equal(f.state().pingpong!.rally, false);
  await f.command("a", "hit");
  assert.equal(f.state().pingpong!.rally, true);
  f.game.leave("b");
  assert.equal(f.state().winnerSessionId, "a");
  assert.equal(f.state().phase, "finished");
  await f.command("b", "join");
  assert.equal(f.state().phase, "playing");
  assert.equal(f.state().winnerSessionId, undefined);
  assert.equal(f.state().message, undefined);
  assert.equal(f.state().pingpong!.rally, false);
});

test("turning table tennis off removes active matches", async () => {
  const f = fixture("pingpong");
  f.players.get("a")!.z = 3; f.players.get("b")!.z = -3;
  await f.command("a", "join"); await f.command("b", "join");
  f.flags.activityPingpong = false;
  f.advance(2100);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.game.snapshot().activities.length, 0);
});

test('golf denies outsiders and remote strokes, keeps players independent and resets only own stopped ball', async () => {
 const f=fixture('golf');f.players.get('a')!.z=5.5;f.players.get('b')!.z=5.5;
 await f.command('outsider','join');assert.equal(f.game.snapshot().activities.length,0);
 f.flags.activityGolf=false;await f.command('a','join');assert.equal(f.game.snapshot().activities.length,0);
 f.flags.activityGolf=true;await f.command('a','join');await f.command('b','join');
 assert.equal(f.state().players.length,2);
 f.players.get('a')!.z=-5;await f.command('a','putt',{yawRad:0,power:.5});assert.equal(f.state().golf!.balls.a.strokes,0);
 f.players.get('a')!.z=5.5;await f.command('a','putt',{yawRad:0,power:.5});assert.equal(f.state().golf!.balls.a.strokes,1);assert.equal(f.state().golf!.balls.b.strokes,0);
 await f.command('a','reset');assert.equal(f.state().golf!.balls.a.strokes,1);
 await f.command('b','reset');assert.equal(f.state().golf!.balls.a.strokes,1);
 f.game.leave('a');assert.equal(f.state().golf!.balls.a,undefined);assert.ok(f.state().golf!.balls.b);
 f.flags.activityGolf=false;f.advance(2100);await new Promise(resolve=>setImmediate(resolve));assert.equal(f.game.snapshot().activities.length,0);
});

test('golf final stopped position is broadcast even between snapshot intervals', async () => {
 const f=fixture('golf');f.players.get('a')!.z=5.5;await f.command('a','join');
 const ball=f.state().golf!.balls.a;ball.velocity.z=-.1;
 f.advance(10);const before=f.messages.length;
 f.advance(50);
 assert.equal(ball.velocity.z,0);
 assert.ok(f.messages.length>before);
});

test('golf caps concurrent golfers at four and never accepts a spectator stroke', async () => {
 const f=fixture('golf');
 for(const id of ['a','b','c','d','e']){f.players.set(id,{x:0,z:5.5,name:id});await f.command(id,'join');}
 assert.equal(f.state().players.length,4);
 await f.command('e','putt',{yawRad:0,power:.5});
 assert.equal(f.state().golf!.balls.e,undefined);
 assert.ok(Object.values(f.state().golf!.balls).every(ball=>ball.strokes===0));
});

test('football allows six players, denies nonmembers and remote steals, and resets team scores',async()=>{
 const f=fixture('football');await f.command('outsider','join');assert.equal(f.game.snapshot().activities.length,0);
 f.flags.activityFootball=false;await f.command('a','join');assert.equal(f.game.snapshot().activities.length,0);f.flags.activityFootball=true;
 for(const id of ['c','d','e','f','g'])f.players.set(id,{x:3,z:1,name:id});
 for(const id of ['a','b','c','d','e','f','g'])await f.command(id,'join');assert.equal(f.state().players.length,6);
 assert.equal(f.state().players.filter(p=>p.team==='blue').length,3);assert.equal(f.state().players.filter(p=>p.team==='orange').length,3);
 await f.command('a','pickup');assert.equal(f.state().football!.ball.ownerSessionId,'a');
 f.players.get('b')!.x=8;await f.command('b','steal');assert.equal(f.state().football!.ball.ownerSessionId,'a');
 f.players.get('b')!.x=1;await f.command('b','steal');assert.equal(f.state().football!.ball.ownerSessionId,'b');
 await f.command('g','shoot');assert.equal(f.state().football!.ball.ownerSessionId,'b');
 f.game.leave('b');assert.equal(f.state().football!.ball.ownerSessionId,undefined);
 f.state().football!.scores.blue=2;f.state().phase='finished';await f.command('a','reset');assert.equal(f.state().football!.scores.blue,0);
 f.flags.activityFootball=false;f.advance(2500);await new Promise(r=>setImmediate(r));assert.equal(f.game.snapshot().activities.length,0);
});

test("tennis joins two players, rejects outsiders, wrong server and disabled activity",async()=>{
const f=fixture("tennis");f.players.get("a")!.z=7;f.players.get("b")!.z=-7;
await f.command("outsider","join");assert.equal(f.game.snapshot().activities.length,0);
f.flags.activityTennis=false;await f.command("a","join");assert.equal(f.game.snapshot().activities.length,0);
f.flags.activityTennis=true;await f.command("a","join");await f.command("b","join");assert.equal(f.state().phase,"playing");
await f.command("b","hit");assert.equal(f.state().tennis?.rally,false);
await f.command("a","hit");assert.equal(f.state().tennis?.rally,true);assert.equal(f.state().tennis?.actions.a?.kind,"serve");
await f.command("outsider","smash");assert.equal(f.state().tennis?.lastHitSessionId,"a");
for(let i=0;i<110;i++)f.advance(50);assert.equal(f.state().tennis?.scores.blue,1);
f.flags.activityTennis=false;f.advance(2200);await new Promise(resolve=>setImmediate(resolve));assert.equal(f.game.snapshot().activities.length,0);
});

test("tennis limits singles to two players and host can reset a finished match",async()=>{
const f=fixture("tennis");f.players.get("a")!.z=7;f.players.get("b")!.z=-7;f.players.set("c",{x:0,z:6,name:"Third"});
await f.command("a","join");await f.command("b","join");await f.command("c","join");assert.equal(f.state().players.length,2);
const s=f.state();s.phase="finished";s.tennis!.winnerTeam="blue";s.tennis!.scores.blue=7;
await f.command("b","reset");assert.equal(f.state().phase,"finished");
await f.command("a","reset");assert.equal(f.state().phase,"playing");assert.deepEqual(f.state().tennis?.scores,{blue:0,orange:0});
});
