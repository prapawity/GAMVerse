import { writeFileSync } from 'node:fs';
import { KENNEY_CHARACTER_IDS, KENNEY_PET_IDS, KENNEY_BLASTER_IDS, GESTURES, HAND_THINGS, weaponAction } from '../../../packages/shared/src/index.ts';
const data = { characters: KENNEY_CHARACTER_IDS, pets: KENNEY_PET_IDS, weapons: KENNEY_BLASTER_IDS.map(id => ({ id, ...weaponAction(id) })), gestures: GESTURES.map(g => ({ id:g.id, looping:g.lasts === 'loop' })), things: HAND_THINGS.map(t => t.id) };
writeFileSync(new URL('./signals.json', import.meta.url), JSON.stringify(data, null, 2) + '\n');
// Capture the reference shot handler and its authoritative hit and tracer recipients.
const { PlayerState } = await import('../../../packages/shared/src/index.ts');
const { blasterShot } = await import('../../../packages/server/src/offices/blasterShot.ts');
Object.defineProperty(performance, 'now', { value: () => 1000, configurable: true });
const shots = [];
for (const spec of [
  { name:'blaster torso', weapon:'blaster-a', targetX:1, endX:2 },
  { name:'bow torso', weapon:'weapon-bow', targetX:1, endX:2 },
  { name:'blade torso', weapon:'weapon-wado', targetX:1, endX:2 },
  { name:'staff torso', weapon:'weapon-staff', targetX:1, endX:2 },
  { name:'ray misses', weapon:'blaster-a', targetX:1, endX:2, endZ:4 },
  { name:'wrong zone', weapon:'blaster-a', targetX:1, endX:2, zone:'other' },
  { name:'excessive range', weapon:'blaster-a', targetX:1, endX:11 },
  { name:'excessive muzzle offset', weapon:'blaster-a', targetX:1, endX:10, startX:5 },
  { name:'vertical miss', weapon:'blaster-a', targetX:1, endX:2, height:6 },
  { name:'muzzle extends the reach', weapon:'blaster-a', targetX:12, endX:12, startX:3 },
  { name:'short shot', weapon:'blaster-a', targetX:1, endX:0.1 },
]) {
  const players = new Map();
  for (const [id,x] of [['a',0],['b',spec.targetX],['far',150]]) { const p=new PlayerState(); p.x=x;p.z=0;p.presence='online';players.set(id,p); }
  players.get('a').weaponId=spec.weapon;
  const payload={start:{x:300+(spec.startX??0),y:spec.height??1,z:300},end:{x:300+spec.endX,y:spec.height??1,z:300+(spec.endZ??0)},targetSessionId:'b'};
  const received=[];
  blasterShot('a',payload,{players,recipients:[...players.keys()].map(id=>({sessionId:id,send:(event,payload)=>received.push({id,event,payload})})),world:()=>({width:600,depth:600}),lastShot:new Map(),zones:new Map(spec.zone?[['b',{id:spec.zone}]]:[]),usernames:new Map([['a','a']])});
  shots.push({...spec,payload,received});
}
writeFileSync(new URL('./signal-shots.json', import.meta.url),JSON.stringify(shots,null,2)+'\n');
