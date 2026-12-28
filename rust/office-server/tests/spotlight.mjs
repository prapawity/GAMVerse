// Reference state transitions from the unchanged TypeScript spotlight service.
import { writeFileSync } from 'node:fs';
import { Spotlight } from '../../../packages/server/src/offices/spotlight.ts';
const roles={admin:'admin',alice:'user',bystander:'user'};
const definitions=[
  {name:'consent and stop',steps:[['admin',{action:'request',targetUsername:'alice'}],['bystander',{action:'respond',requestId:'latest',accept:true}],['alice',{action:'respond',requestId:'latest',accept:true}],['bystander',{action:'stop',targetUsername:'alice'}],['alice',{action:'stop',targetUsername:'alice'}]]},
  {name:'duplicate decline and cancel',steps:[['admin',{action:'request',targetUsername:'alice'}],['admin',{action:'request',targetUsername:'alice'}],['alice',{action:'respond',requestId:'latest',accept:false}],['admin',{action:'request',targetUsername:'alice'}],['bystander',{action:'cancel',requestId:'latest'}],['admin',{action:'cancel',requestId:'latest'}]]},
  {name:'membership and requester role',steps:[['alice',{action:'request',targetUsername:'admin'}],['admin',{action:'request',targetUsername:'outsider'}],['admin',{action:'request',targetUsername:'alice'}],['alice',{action:'respond',requestId:'latest',accept:true},{admin:'user'}]]},
];
const cases=[];
const originalNow=Date.now;Date.now=()=>1700000000000;
try {
for(const definition of definitions){
  let currentRoles={...roles},latest='missing-request',previousEpoch;
  const spotlight=new Spotlight('office',{role:async user=>currentRoles[user]??null,revoke:async()=>{},changed:()=>{}});
  previousEpoch=spotlight.snapshot().epoch;
  const steps=[];
  for(const [sender,payload,changedRoles] of definition.steps){
    if(changedRoles)Object.assign(currentRoles,changedRoles);
    const command={...payload,...(payload.requestId==='latest'?{requestId:latest}:{})};
    let ok=true;try{await spotlight.command(sender,command);}catch{ok=false;}
    const requests=spotlight.requestSnapshot('admin').outgoing;
    if(requests.length)latest=requests.at(-1).id;
    const snapshot=spotlight.snapshot();
    steps.push({sender,payload,roles:{...currentRoles},ok,usernames:snapshot.usernames,rotated:snapshot.epoch!==previousEpoch,requests:requests.map(({fromUsername,targetUsername,expiresAtMs})=>({fromUsername,targetUsername,expiresAtMs}))});
    previousEpoch=snapshot.epoch;
  }
  cases.push({name:definition.name,steps});await spotlight.close();
}
}finally{Date.now=originalNow;}
writeFileSync(new URL('./spotlight.json',import.meta.url),JSON.stringify(cases,null,2)+'\n');
