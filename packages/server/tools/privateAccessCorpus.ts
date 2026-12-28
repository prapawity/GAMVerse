/** Deterministic answers from the unchanged Node access rules for the Rust server. */
import { writeFileSync } from "node:fs";
import type { RoomLayoutZone, PrivateZoneCommand } from "@gammyverse/shared";
import { PrivateZoneAccess, type PrivatePerson } from "../src/offices/privateZoneAccess.js";
const zones: RoomLayoutZone[] = [
  {id:"meeting",kind:"meeting",name:"Meeting",x:12,z:0,width:6,depth:6,color:"#ffffff"},
  {id:"desk",kind:"private",name:"Desk",ownerUsername:"owner",x:-12,z:0,width:6,depth:6,color:"#ffffff"},
];
const access = new PrivateZoneAccess("office", "incarnation");
const people = new Map<string,PrivatePerson>();
const zoneBySession = new Map<string,string>();
let now = 1000;
const steps: unknown[] = [];
function capture(input: Record<string,unknown>, error: string|null = null) {
  steps.push({input, now, error, snapshots:[...people].flatMap(([id])=>zones.map(zone=>({id,zone:zone.id,
    value:access.snapshot(id,zone.id,"ready",now), canEnter:access.canEnter(id,zone.id,now), mayHear:access.mayHear(id,zone.id,now)}))),
    locked:[...access.lockedIds()].sort()});
}
function reconcile(input:Record<string,unknown>){access.reconcile({zones,people,zoneBySession},now);capture(input);}
reconcile({kind:"reconcile"});
function person(id:string, zone:string|null) {
  people.set(id,{sessionId:id,username:id,displayName:id,active:true,online:true});
  if(zone) zoneBySession.set(id,zone); else zoneBySession.delete(id);
  reconcile({kind:"person",id,zone});
}
function move(id:string,zone:string|null){if(zone)zoneBySession.set(id,zone);else zoneBySession.delete(id);reconcile({kind:"move",id,zone});}
function action(id:string,zone:string,action:string, extra:Record<string,unknown>={}) {
  now+=1000;
  const revision=access.revision(zone);
  const command={requestId:`request-${steps.length}`,zoneId:zone,expectedRevision:revision,action,...extra} as PrivateZoneCommand;
  let error:string|null=null;
  try{access.apply(id,command,now,`knock-${steps.length}`);}catch(problem){error=(problem as Error).message;}
  capture({kind:"action",id,command,knockId:`knock-${steps.length}`},error);
}
person("host","meeting");person("guest",null);person("outsider",null);person("owner","desk");
action("host","meeting","lock",{reason:"Focus"});
person("zguest",null);person("aguest",null);
action("zguest","meeting","knock");action("aguest","meeting","knock");
action("host","meeting","admit",{knockId:access.ownKnock("zguest","meeting")?.id});
action("host","meeting","admit",{knockId:access.ownKnock("aguest","meeting")?.id});
action("guest","meeting","lock");
action("guest","meeting","knock");
action("outsider","meeting","knock");
action("guest","desk","knock");
action("host","meeting","admit",{knockId:access.ownKnock("guest","meeting")?.id});
move("guest","meeting");
action("guest","meeting","lock");
action("host","meeting","revoke",{targetSessionId:"guest"});
action("guest","meeting","knock");
action("host","meeting","admit",{knockId:access.ownKnock("guest","meeting")?.id});
now+=600000;reconcile({kind:"reconcile"});
action("host","meeting","decline",{knockId:access.ownKnock("outsider","meeting")?.id});
action("owner","desk","lock");
action("guest","desk","knock");
action("owner","desk","admit",{knockId:access.ownKnock("guest","desk")?.id});
move("guest","desk");
access.removeSession("guest",true);capture({kind:"remove",id:"guest",retain:true});
people.get("guest")!.online=true;people.get("guest")!.active=true;reconcile({kind:"restore",id:"guest"});
access.removeSession("guest",false);capture({kind:"remove",id:"guest",retain:false});
person("replacement","desk");
access.updateOwner("desk","replacement");capture({kind:"owner",zone:"desk",owner:"replacement"});
move("owner",null);move("replacement",null);move("guest",null);
move("host",null);move("outsider",null);
now+=600000;reconcile({kind:"reconcile"});
let error:string|null=null;
try{access.lockForMeeting("meeting",["host","outsider"],now);}catch(problem){error=(problem as Error).message;}
capture({kind:"meeting",zone:"meeting",sessions:["host","outsider"]},error);
now+=600000;reconcile({kind:"reconcile"});
writeFileSync(new URL("../../../rust/office-server/tests/private-access.json",import.meta.url),JSON.stringify({zones,steps},null,2)+"\n");
