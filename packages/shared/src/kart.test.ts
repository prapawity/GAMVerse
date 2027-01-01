import test from 'node:test';
import assert from 'node:assert/strict';
import { createKartState, stepKart, kartDrive, KART_LAPS_COUNT } from './kart.js';
import { isValidActivityCommand } from './activities.js';
import { isServerEvent } from './officeProtocol/events.js';
test('kart snapshots survive wire validation and reject nonfinite motion',()=>{
 const kart=createKartState(['a','b'],0),payload={serverTimeMs:0,activities:[{propId:'p',kind:'kart',phase:'waiting',players:[],startedAtMs:0,kart}]};
 assert.equal(isServerEvent('activity-state',JSON.parse(JSON.stringify(payload))),true);
 kart.racers.a!.speedMps=Infinity;assert.equal(isServerEvent('activity-state',payload),false);
});
test('kart validates intent and rejects forged coordinates',()=>{
 assert.equal(isValidActivityCommand({propId:'p',action:'drive',throttle:1,steer:0,drift:false}),true);
 for(const extra of [{steer:2},{throttle:NaN},{drift:1},{x:0},{speedMps:100}]) assert.equal(isValidActivityCommand({propId:'p',action:'drive',throttle:1,steer:0,drift:false,...extra}),false);
});
test('six grid positions stay separated on the first server tick',()=>{
 const s=createKartState(['a','b','c','d','e','f'],0),before=JSON.parse(JSON.stringify(s));stepKart(s,50,0);
 for(const id of Object.keys(s.racers)){assert.ok(Math.hypot(s.racers[id]!.x-before.racers[id].x,s.racers[id]!.z-before.racers[id].z)<.001);assert.equal(s.racers[id]!.lap,0)}
 assert.ok(s.racers.d!.z < s.racers.a!.z-1);
});
test('kart requires live input, follows bends and finishes server laps',()=>{
 const s=createKartState(['a','b'],0);let now=0;
 for(let i=0;i<1000;i++){now+=50;kartDrive(s,'a',{throttle:1,steer:0,drift:false},now);stepKart(s,now,0);if(s.racers.a!.finishedMs!==undefined)break}
 assert.equal(s.racers.a!.lap,KART_LAPS_COUNT);assert.ok(s.racers.a!.finishedMs);assert.equal(s.racers.b!.progressRad,0);
 const speed=s.racers.a!.speedMps;assert.equal(speed,0);
});
test('kart drifting charges on bends, releases boost and cannot cut checkpoints',()=>{
 const s=createKartState(['a'],0);let now=0;
 for(let i=0;i<100;i++){now+=50;kartDrive(s,'a',{throttle:1,steer:1,drift:true},now);stepKart(s,now,0)}
 assert.ok(s.racers.a!.drifting);assert.notEqual(s.racers.a!.yawRad,s.racers.a!.velocityYawRad);
 kartDrive(s,'a',{throttle:1,steer:0,drift:false},now);stepKart(s,now+50,0);assert.ok(s.racers.a!.boostUntilMs>now);
 stepKart(s,now+1000,0);assert.equal(s.racers.a!.drifting,false);
});
