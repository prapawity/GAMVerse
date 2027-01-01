import * as THREE from "three";
import type { ActivitySnapshot, RoomLayoutProp } from "@gammyverse/shared";
import { tennisDisplayPosition, tennisLandingPosition } from "./tennisVisual";
type Person={x:number;z:number};
type Court={root:THREE.Group;ball:THREE.Group;shadow:THREE.Mesh;landing:THREE.Mesh;markers:Map<string,THREE.Mesh>};
const BALL_RADIUS_M=.14, MARKER_RADIUS_M=.43;
/** Tennis rendering consumes the authoritative ball and action clock. */
export class TennisWorld {
 private courts=new Map<string,Court>();
 private sphere=new THREE.SphereGeometry(BALL_RADIUS_M,16,12);
 private seam=new THREE.TorusGeometry(BALL_RADIUS_M+.002,.008,4,24);
 private ring=new THREE.RingGeometry(MARKER_RADIUS_M-.07,MARKER_RADIUS_M,24);
 private landingShape=new THREE.RingGeometry(.38,.48,32);
 private shadowShape=new THREE.CircleGeometry(.16,12);
 private yellow=new THREE.MeshLambertMaterial({color:"#dcf34c"});
 private white=new THREE.MeshBasicMaterial({color:"#fffce5"});
 private gold=new THREE.MeshBasicMaterial({color:"#ffda50",side:THREE.DoubleSide});
 private blue=new THREE.MeshBasicMaterial({color:"#387dff",side:THREE.DoubleSide});
 private orange=new THREE.MeshBasicMaterial({color:"#ff923d",side:THREE.DoubleSide});
 private shade=new THREE.MeshBasicMaterial({color:"#132c32",transparent:true,opacity:.38,depthWrite:false});
 constructor(private scene:THREE.Scene){}
 frame(props:readonly RoomLayoutProp[],states:readonly ActivitySnapshot[],nowMs:number,offsetX:number,offsetZ:number,heightAt:(x:number,z:number)=>number,people:ReadonlyMap<string,Person>){
  const live=new Set<string>();
  for(const state of states){
   const game=state.tennis,prop=game&&props.find(q=>q.id===state.propId&&q.asset==="activity-tennis");
   if(!game||!prop)continue;
   live.add(prop.id);let court=this.courts.get(prop.id);
   if(!court){
    const root=new THREE.Group(),ball=new THREE.Group();ball.name="activity-tennis-ball";
    ball.add(new THREE.Mesh(this.sphere,this.yellow));
    for(const angle of [-.6,.6]){const seam=new THREE.Mesh(this.seam,this.white);seam.rotation.y=angle;ball.add(seam);}
    const shadow=new THREE.Mesh(this.shadowShape,this.shade),landing=new THREE.Mesh(this.landingShape,this.gold);
    shadow.rotation.x=landing.rotation.x=-Math.PI/2;landing.name="activity-tennis-landing";
    root.add(ball,shadow,landing);this.scene.add(root);
    court={root,ball,shadow,landing,markers:new Map()};this.courts.set(prop.id,court);
   }
   court.root.position.set(prop.x+offsetX,heightAt(prop.x,prop.z),prop.z+offsetZ);court.root.rotation.y=prop.rotation;
   const point=game.rally?tennisDisplayPosition(game.shuttle,nowMs):game.shuttle.position;
   court.ball.position.set(point.x,point.y,point.z);court.ball.rotation.set(nowMs/250,nowMs/430,0);
   court.shadow.position.set(point.x,.08,point.z);
   court.landing.visible=game.rally;
   if(game.rally){const p=tennisLandingPosition(game.shuttle);court.landing.position.set(p.x,p.y,p.z);}
   for(const [id,marker]of court.markers)if(!state.players.some(p=>p.sessionId===id)){marker.removeFromParent();court.markers.delete(id);}else marker.visible=false;
   for(const player of state.players){
    const p=people.get(player.sessionId);if(!p)continue;
    let marker=court.markers.get(player.sessionId);
    if(!marker){marker=new THREE.Mesh(this.ring,player.team==="orange"?this.orange:this.blue);marker.rotation.x=-Math.PI/2;court.root.add(marker);court.markers.set(player.sessionId,marker);}
    const dx=p.x-prop.x,dz=p.z-prop.z,c=Math.cos(prop.rotation),s=Math.sin(prop.rotation);
    marker.position.set(dx*c-dz*s,.09,dx*s+dz*c);marker.visible=true;
   }
  }
  for(const[id,court]of this.courts)if(!live.has(id)){court.root.removeFromParent();this.courts.delete(id);}
 }
 targetPosition(id:string){return this.courts.get(id)?.ball.getWorldPosition(new THREE.Vector3());}
 dispose(){for(const c of this.courts.values())c.root.removeFromParent();this.courts.clear();for(const r of[this.sphere,this.seam,this.ring,this.landingShape,this.shadowShape,this.yellow,this.white,this.gold,this.blue,this.orange,this.shade])r.dispose();}
}
