export const KART_WIDTH_M = 32;
export const KART_DEPTH_M = 44;
export const KART_RADIUS_X_M = 12;
export const KART_RADIUS_Z_M = 18;
export const KART_TRACK_WIDTH_M = 6;
export const KART_LAPS_COUNT = 3;
export const KART_MAX_PLAYERS = 6;
export const KART_MAX_SPEED_MPS = 12;
export const KART_INPUT_TIMEOUT_MS = 450;
export const KART_SNAPSHOT_INTERVAL_MS = 75;
export const KART_RACE_TIMEOUT_MS = 150_000;
const ACCELERATION_MPS2 = 5, BRAKING_MPS2 = 12, LANE_SPEED_MPS = 2.5;
const BOOST_SPEED_MPS = 16, BOOST_DURATION_MS = 1_200;
export const KART_DRIFT_CHARGE_MS = 650;
const MAX_STEP_MS = 150, MAX_LANE_M = 1.8, TURN_RAD = Math.PI * 2;
export type KartInput = { throttle: number; steer: number; drift: boolean };
export type KartRacer = {
 x:number; z:number; yawRad:number; velocityYawRad:number; speedMps:number; steering:number; drifting:boolean;
 progressRad:number; laneM:number; lap:number; checkpoint:number; atMs:number; finishedMs?:number;
 boostUntilMs:number; driftChargeMs:number;
};
export type KartState = { racers: Record<string,KartRacer>; atMs:number };
// Inputs remain in the room and are never part of the broadcast snapshot.
const inputs = new WeakMap<KartState,Map<string,KartInput & {atMs:number}>>();
export function insideKartTrack(p:{x:number;z:number}, marginM=0) {
 return Math.abs(p.x)<=KART_WIDTH_M/2+marginM && Math.abs(p.z)<=KART_DEPTH_M/2+marginM;
}
export function createKartState(ids:readonly string[],nowMs:number):KartState {
 const state:KartState={racers:{},atMs:nowMs};
 for(const [i,id]of ids.entries()){
  const laneM=(i%3-1)*1.3,progressRad=-Math.floor(i/3)*.1,theta=progressRad-Math.PI/2;
  const yawRad=Math.atan2((KART_RADIUS_X_M+laneM)*Math.cos(theta),-(KART_RADIUS_Z_M+laneM)*Math.sin(theta));
  state.racers[id]={x:(KART_RADIUS_X_M+laneM)*Math.sin(theta),z:(KART_RADIUS_Z_M+laneM)*Math.cos(theta),yawRad,velocityYawRad:yawRad,speedMps:0,steering:0,drifting:false,progressRad,laneM,lap:0,checkpoint:0,atMs:nowMs,boostUntilMs:0,driftChargeMs:0};
 }
 inputs.set(state,new Map());return state;
}
export function kartDrive(state:KartState,id:string,input:KartInput,nowMs:number):boolean {
 if(!state.racers[id]||state.racers[id]!.finishedMs!==undefined)return false;
 inputs.get(state)?.set(id,{...input,atMs:nowMs});return true;
}
export function kartStandings(state:KartState):string[]{
 return Object.keys(state.racers).sort((a,b)=>{
  const x=state.racers[a]!,y=state.racers[b]!;
  if(x.finishedMs!==undefined||y.finishedMs!==undefined)return(x.finishedMs??Infinity)-(y.finishedMs??Infinity);
  return y.progressRad-x.progressRad;
 });
}
export function stepKart(state:KartState,nowMs:number,startedAtMs:number):void {
 const dtMs=Math.max(0,Math.min(MAX_STEP_MS,nowMs-Math.max(state.atMs,startedAtMs))),dt=dtMs/1000;state.atMs=nowMs;
 if(nowMs<startedAtMs)return;
 for(const[id,r]of Object.entries(state.racers)){
  if(r.finishedMs!==undefined)continue;
  const held=inputs.get(state)?.get(id),live=held&&nowMs-held.atMs<=KART_INPUT_TIMEOUT_MS;
  const throttle=live?held.throttle:0,steer=live?held.steer:0;
  const drift=!!(live&&held.drift&&r.speedMps>3);
  if(r.drifting&&!drift&&r.driftChargeMs>=KART_DRIFT_CHARGE_MS)r.boostUntilMs=nowMs+BOOST_DURATION_MS;
  r.drifting=drift;r.driftChargeMs=drift?r.driftChargeMs+dtMs:0;
  const target=throttle>0?(nowMs<r.boostUntilMs?BOOST_SPEED_MPS:KART_MAX_SPEED_MPS):0;
  r.speedMps=throttle>0 ? Math.min(target,r.speedMps+ACCELERATION_MPS2*dt) : Math.max(0,r.speedMps-(throttle<0?BRAKING_MPS2:live?3:6)*dt);
  r.laneM=Math.max(-MAX_LANE_M,Math.min(MAX_LANE_M,r.laneM+steer*LANE_SPEED_MPS*dt));
  const theta=r.progressRad-Math.PI/2;
  const radiusM=Math.hypot((KART_RADIUS_X_M+r.laneM)*Math.cos(theta),(KART_RADIUS_Z_M+r.laneM)*Math.sin(theta));
  r.progressRad+=r.speedMps*dt/radiusM;
  r.lap=Math.max(0,Math.min(KART_LAPS_COUNT,Math.floor(r.progressRad/TURN_RAD)));r.checkpoint=Math.max(0,Math.floor(r.progressRad/(Math.PI/2)));
  const angle=r.progressRad-Math.PI/2;
  r.x=(KART_RADIUS_X_M+r.laneM)*Math.sin(angle);r.z=(KART_RADIUS_Z_M+r.laneM)*Math.cos(angle);
  r.velocityYawRad=Math.atan2((KART_RADIUS_X_M+r.laneM)*Math.cos(angle),-(KART_RADIUS_Z_M+r.laneM)*Math.sin(angle));
  r.steering=steer;r.yawRad=r.velocityYawRad+(drift?0.42+steer*.12:steer*.06);r.atMs=nowMs;
  if(r.lap>=KART_LAPS_COUNT){r.finishedMs=nowMs-startedAtMs;r.speedMps=0;r.drifting=false}
 }
}
