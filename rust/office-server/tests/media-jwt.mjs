// Run from packages/server with node --import tsx ../../rust/office-server/tests/media-jwt.mjs.
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createMeetingAudioToken,createPrivateVoiceToken,createProximityAudioToken,createConnectionCheckTickets,createSpotlightToken,liveKitIdentity } from '../../../packages/server/src/media/service.ts';
process.env.LIVEKIT_URL='wss://media.fixture.test';
process.env.LIVEKIT_API_KEY='fixture-key';
process.env.LIVEKIT_API_SECRET='fixture-signing-secret-for-parity';
const epoch='a'.repeat(24), room=`office-office-zone-${epoch}`, identity=liveKitIdentity('alice','fixture-session');
const descriptor={officeId:'office',roomIncarnationId:'incarnation',zoneId:'meeting',kind:'meeting',generation:0,epoch,roomName:room,available:true,state:'ready'};
const cases=[];
function add(kind,token,identity,room,ttl,publish){
  const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url'));
  assert.equal(claims.exp-claims.nbf,ttl,`actual SDK ttl for ${identity}`);
  assert.ok(Math.abs(claims.nbf-Math.floor(Date.now()/1000))<=2);
  claims.nbf=1700000000;claims.exp=1700000000+ttl;
  const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
  const unsigned=Buffer.from(JSON.stringify({alg:'HS256'})).toString('base64url')+'.'+Buffer.from(JSON.stringify(canonical(claims))).toString('base64url');
  cases.push({kind,identity,room,ttl,publish,claims,canonicalToken:unsigned+'.'+createHmac('sha256',process.env.LIVEKIT_API_SECRET).update(unsigned).digest('base64url')});
}
for(const kind of ['meeting','private','proximity'])for(const mode of ['join','listen']){
  const result=kind==='proximity'?await createProximityAudioToken('alice',identity,'office',epoch,mode):await (kind==='meeting'?createMeetingAudioToken:createPrivateVoiceToken)('alice',identity,{...descriptor,kind},mode);
  add(kind,result.token,identity,result.roomName,kind==='meeting'?300:60,mode==='join');
}
for(const publish of [false,true]){
const spotlight=await createSpotlightToken('alice',identity,`office-office-spotlight-${epoch}`,publish);
add('spotlight',spotlight.token,identity,spotlight.roomName,60,publish);
}
const check=await createConnectionCheckTickets('check-fixture');
for(const name of ['speak','listen'])add('check',check[name],name,'check-fixture',60,name==='speak');
writeFileSync(new URL('./media-jwt.json',import.meta.url),JSON.stringify(cases,null,2)+'\n');
