import { TENNIS_ACTION_DURATION_MS, type ActivitySnapshot, type RoomLayoutProp } from "@gammyverse/shared";
import { tennisDisplayPosition, tennisLandingPosition } from "../activities/tennisVisual";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";
const RACKET_LENGTH_M=.7, BALL_RADIUS_PX=5;
type Person={x:number;z:number;rotation:number};
export function drawMap2dTennis(ctx:CanvasRenderingContext2D,p:Map2dProjection,props:readonly RoomLayoutProp[],states:readonly ActivitySnapshot[],nowMs:number,people:ReadonlyMap<string,Person>=new Map()){
 for(const state of states){
  const game=state.tennis,prop=game&&props.find(q=>q.id===state.propId);if(!game||!prop)continue;
  const c=Math.cos(prop.rotation),s=Math.sin(prop.rotation);
  const place=(q:{x:number;z:number})=>({x:prop.x+q.x*c+q.z*s,z:prop.z-q.x*s+q.z*c});
  const point=game.rally?tennisDisplayPosition(game.shuttle,nowMs):game.shuttle.position;
  const shown=worldToScreen(p,place(point),point.y),ground=worldToScreen(p,place(point));
  ctx.save();
  for(const player of state.players){
   const person=people.get(player.sessionId);if(!person)continue;
   const q=worldToScreen(p,person,.1),action=game.actions[player.sessionId],elapsed=action?nowMs-action.startedAtMs:Infinity;
   const swing=elapsed>=0&&elapsed<TENNIS_ACTION_DURATION_MS?Math.sin(elapsed/TENNIS_ACTION_DURATION_MS*Math.PI):0;
   ctx.strokeStyle=player.team==="orange"?"#ff923d":"#387dff";ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(q.x,q.y,p.pxPerM*.45,p.pxPerM*.3,0,0,Math.PI*2);ctx.stroke();
   const angle=person.rotation+(swing-.5)*2,reach=p.pxPerM*RACKET_LENGTH_M;
   const head={x:q.x+Math.cos(angle)*reach,y:q.y+Math.sin(angle)*reach-p.pxPerM*.7};
   ctx.strokeStyle="#182e3d";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(q.x,q.y-p.pxPerM*.55);ctx.lineTo(head.x,head.y);ctx.stroke();
   ctx.strokeStyle="#d7ed5a";ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(head.x,head.y,Math.max(4,p.pxPerM*.18),Math.max(6,p.pxPerM*.25),-angle,0,Math.PI*2);ctx.stroke();
  }
  if(game.rally){const target=worldToScreen(p,place(tennisLandingPosition(game.shuttle)));ctx.strokeStyle="#17343d";ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(target.x,target.y,p.pxPerM*.45,p.pxPerM*.3,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle="#ffda50";ctx.lineWidth=2;ctx.stroke();}
  ctx.fillStyle="#17333770";ctx.beginPath();ctx.ellipse(ground.x,ground.y,4,2,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#dcf34c";ctx.strokeStyle="#173337";ctx.lineWidth=2;ctx.beginPath();ctx.arc(shown.x,shown.y,BALL_RADIUS_PX,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.strokeStyle="#fffce5";ctx.lineWidth=1;ctx.beginPath();ctx.arc(shown.x-3,shown.y,4,-Math.PI/2,Math.PI/2);ctx.stroke();ctx.restore();
 }
}
