import type { ActivitySnapshot, RoomLayoutProp, KartRacer } from '@gammyverse/shared';
const EXTRAPOLATION_MAX_MS=100, CHASE_DISTANCE_M=7, CHASE_HEIGHT_M=3.8, EYE_HEIGHT_M=1.35, FPP_FOV_DEG=76, CHASE_FOV_DEG=58;
type Racer=Pick<KartRacer,"x"|"z"|"yawRad"|"velocityYawRad"|"speedMps"|"steering"|"drifting"|"atMs"|"finishedMs">;
export function kartVisualPose(racer:Racer,nowMs:number){
 const seconds=racer.finishedMs!==undefined?0:Math.max(0,Math.min(EXTRAPOLATION_MAX_MS,nowMs-racer.atMs))/1000;
 const driftAmount=racer.drifting?Math.min(1,Math.abs(racer.speedMps)/5):0;
 return {x:racer.x+Math.sin(racer.velocityYawRad)*racer.speedMps*seconds,z:racer.z+Math.cos(racer.velocityYawRad)*racer.speedMps*seconds,yawRad:racer.yawRad,rollRad:-racer.steering*Math.min(.12,Math.abs(racer.speedMps)*.012),steerRad:racer.steering*.45,driftAmount};
}
type Input={state:ActivitySnapshot;prop:RoomLayoutProp;sessionId:string;aspect:number;groundY?:number;offsetX?:number;offsetZ?:number;firstPerson?:boolean;nowMs?:number};
export function kartCameraPose({state,prop,sessionId,aspect,groundY=0,offsetX=0,offsetZ=0,firstPerson=false,nowMs}:Input){
 const racer=state.kart?.racers[sessionId];if(!racer)return undefined;
 const pose=kartVisualPose(racer,nowMs??racer.atMs);
 const c=Math.cos(prop.rotation),s=Math.sin(prop.rotation),yawRad=prop.rotation+racer.yawRad;
 const center={x:prop.x+offsetX+c*pose.x+s*pose.z,y:groundY,z:prop.z+offsetZ-s*pose.x+c*pose.z};
 const forward={x:Math.sin(yawRad),z:Math.cos(yawRad)},distance=CHASE_DISTANCE_M*(aspect<.9?1.25:1);
 const position=firstPerson?{x:center.x-forward.x*.3,y:center.y+EYE_HEIGHT_M,z:center.z-forward.z*.3}:{x:center.x-forward.x*distance,y:center.y+CHASE_HEIGHT_M,z:center.z-forward.z*distance};
 return {position,lookAt:{x:center.x+forward.x*8,y:center.y+(firstPerson ? .85 : .8),z:center.z+forward.z*8},fov:firstPerson?FPP_FOV_DEG:CHASE_FOV_DEG,yawRad:yawRad+Math.PI};
}
