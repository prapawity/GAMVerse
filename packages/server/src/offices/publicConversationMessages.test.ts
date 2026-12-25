import assert from "node:assert/strict";
import test from "node:test";
import type { PublicConversationSummary } from "@gammyverse/shared";
import { PublicConversationMessages, type PublicConversationState } from "./publicConversationMessages.js";
import { PublicConversations } from "./publicConversations.js";
import type { JourneyAim, JourneyOptions } from "./journeys.js";
import type { MeetParticipant } from "./meetRules.js";
function fixture() {
  let nowMs = 1000;
  let authorized = true;
  let authorize = async () => authorized;
  const participant: MeetParticipant = {username:"alice",sessionId:"session",displayName:"Alice",x:-6,z:0,status:"away",presence:"online",active:true};
  let conversation: PublicConversationSummary | undefined = {id:"conversation",kind:"proximity",name:"Nearby",participantNames:["Bob"],participantCount:1,location:{x:6,z:0}};
  const walks: {aim: JourneyAim; options: JourneyOptions}[] = [];
  let meetingZoneId: string | undefined;
  const sent: {event:string;payload:unknown}[] = [];
  const state: PublicConversationState = {participant:()=>participant,authorize:()=>authorize(),conversation:()=>conversation ? {summary:conversation,meetingZoneId} : undefined,walk:(_id,aim,options)=>{walks.push({aim,options});},navigationIntent:()=>{}};
  const discovery = new PublicConversations("office","incarnation");
  const messages = new PublicConversationMessages(state,discovery,()=>nowMs);
  const client = {sessionId:"session",send:(event:string,payload:unknown)=>{sent.push({event,payload});}};
  return {messages,client,walks,sent,participant,room:(id:string)=>{meetingZoneId=id;},deny:()=>{authorized=false;},remove:()=>{conversation=undefined;},advance:()=>{nowMs+=1000;},authorize:(read:()=>Promise<boolean>)=>{authorize=read;}};
}
const results=(f:ReturnType<typeof fixture>)=>f.sent.filter(event=>event.event==="approach-conversation-result").map(event=>(event.payload as {status:string}).status);
test("Approach navigates Busy using server destination and never changes media membership",async()=>{
  const f=fixture();await f.messages.approach(f.client,{conversationId:"conversation",requestId:"request"});
  assert.deepEqual(f.walks.map(walk=>walk.aim),[{kind:"place",at:{x:6,z:0}}]);
  f.walks[0]!.options.onStart!();f.walks[0]!.options.onEnd!("arrived");
  assert.equal(f.sent.some(event=>event.event==="conversation-snapshot"),false);
  assert.deepEqual(results(f),["started"]);
});
test("stale conversation, role denial and injected coordinates cannot create routes",async()=>{
  for(const mode of ["stale","denied","coords"] as const){
    const f=fixture();if(mode==="stale")f.remove();if(mode==="denied")f.deny();
    await f.messages.approach(f.client,{conversationId:"conversation",requestId:"request",...(mode==="coords"?{x:999,z:999}:{})});
    assert.equal(f.walks.length,0,mode);
  }
});
test("new intent during authorization cancels pending approach; command work is rate limited",async()=>{
  const f=fixture();let release!:()=>void;
  f.authorize(()=>new Promise(resolve=>{release=()=>resolve(true);}));
  const pending=f.messages.approach(f.client,{conversationId:"conversation",requestId:"first"});
  await f.messages.approach(f.client,{conversationId:"conversation",requestId:"second"});
  f.messages.invalidate(f.client.sessionId);release();await pending;
  assert.equal(f.walks.length,0);
  assert.equal(f.sent.some(event=>event.event==="auto-move-status"),true);
});
test("a meeting is approached by its room; a way that cannot be found is said",async()=>{
  const f=fixture();f.room("meeting-1");
  await f.messages.approach(f.client,{conversationId:"conversation",requestId:"request"});
  assert.deepEqual(f.walks[0]!.aim,{kind:"room",zoneId:"meeting-1"});
  f.walks[0]!.options.onEnd!("no-way");
  assert.deepEqual(results(f),["unreachable"]);
});
test("inactive requesters cannot read discovery or approach",async()=>{
  const f=fixture();f.participant.active=false;
  f.messages.sync(f.client,{});await f.messages.approach(f.client,{conversationId:"conversation",requestId:"request"});
  assert.deepEqual([f.sent,f.walks],[[],[]]);
});
