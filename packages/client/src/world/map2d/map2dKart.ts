import type {ActivitySnapshot,RoomLayoutProp} from '@gammyverse/shared';
import {kartVisualPose} from '../activities/kartVisual';
import {worldToScreen,type Map2dProjection} from './map2dProjection';
const COLORS=['#3a8bff','#ff963a','#a66dff','#f5ce42','#ee5d9a','#39c3a2'];
/** Overhead cars share the server's heading and drift slip with the 3D view. */
export function drawMap2dKart(ctx:CanvasRenderingContext2D,p:Map2dProjection,props:readonly RoomLayoutProp[],states:readonly ActivitySnapshot[],nowMs:number,localId:string|null=null){
 for(const state of states){const game=state.kart,prop=game&&props.find(q=>q.id===state.propId);if(!game||!prop)continue;const c=Math.cos(prop.rotation),s=Math.sin(prop.rotation);
  for(const [id,racer]of Object.entries(game.racers)){const pose=kartVisualPose(racer,nowMs),q=worldToScreen(p,{x:prop.x+c*pose.x+s*pose.z,z:prop.z-s*pose.x+c*pose.z},.12);ctx.save();ctx.translate(q.x,q.y);ctx.rotate(-(prop.rotation+pose.yawRad));const scale=Math.max(8,p.pxPerM);ctx.scale(scale,scale);
   if(pose.driftAmount){ctx.fillStyle='#e6e5d3a0';for(let i=0;i<4;i++){const age=(nowMs/600+i/4)%1;ctx.beginPath();ctx.ellipse((i%2?1:-1)*(.6+age*.3),-.6-age*1.7,.15+age*.2,.2+age*.35,0,0,Math.PI*2);ctx.fill()}ctx.strokeStyle='#202b3180';ctx.lineWidth=.09;for(const x of [-.6,.6]){ctx.beginPath();ctx.moveTo(x,-.6);ctx.lineTo(x+pose.steerRad,-1.8);ctx.stroke()}}
   ctx.fillStyle='#152331';for(const x of [-.75,.5])for(const z of [-.8,.5])ctx.fillRect(x,z,.25,.45);
   ctx.fillStyle=COLORS[Math.max(0,state.players.findIndex(x=>x.sessionId===id))%COLORS.length];ctx.strokeStyle='#142b37';ctx.lineWidth=.08;ctx.beginPath();ctx.roundRect(-.58,-.9,1.16,1.8,.15);ctx.fill();ctx.stroke();ctx.fillStyle='#fff7dc';ctx.fillRect(-.15,.25,.3,.57);ctx.fillStyle='#142b37';ctx.fillRect(-.25,-.45,.5,.5);ctx.fillStyle='#ffefc9';ctx.beginPath();ctx.arc(0,-.22,.23,0,Math.PI*2);ctx.fill();
   if(id===localId){ctx.fillStyle="#ffde4d";ctx.strokeStyle="#102a3b";ctx.lineWidth=.12;ctx.beginPath();ctx.moveTo(-.45,1.95);ctx.lineTo(0,1.22);ctx.lineTo(.45,1.95);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle="#fff7dc";ctx.lineWidth=.11;ctx.strokeRect(-.9,-1.15,1.8,2.3)}
   ctx.restore();
  }
 }
}
