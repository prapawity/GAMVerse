import * as T from 'three';
import type {ActivitySnapshot,RoomLayoutProp} from '@gammyverse/shared';
import {kartVisualPose} from './kartVisual';
const COLORS=['#3a8bff','#ff963a','#a66dff','#f5ce42','#ee5d9a','#39c3a2'],WHEEL_RADIUS_M=.24,GROUND_LIFT_M=.13;
type Car={root:T.Group;body:T.Group;wheels:T.Group[];smoke:T.Mesh[];cockpit:T.Group;number:T.Mesh;steering:T.Mesh;resources:Array<T.Material|T.BufferGeometry>};
/** Small race cars have steerable front wheels, seated helmets and a visible cockpit. */
export class KartWorld{
 private tracks=new Map<string,{root:T.Group;cars:Map<string,Car>}>();
 private resources:Array<T.Material|T.BufferGeometry>=[];
 constructor(private scene:T.Scene){}
 private material(color:string,transparent=false){const m=new T.MeshLambertMaterial({color,transparent,opacity:transparent?.4:1});this.resources.push(m);return m}
 private box(root:T.Object3D,size:number[],at:number[],material:T.Material){const g=new T.BoxGeometry(size[0],size[1],size[2]);this.resources.push(g);const m=new T.Mesh(g,material);m.position.set(at[0],at[1],at[2]);m.castShadow=true;root.add(m);return m}
 private car(index:number):Car{
  const resourceStart=this.resources.length;
  const root=new T.Group(),body=new T.Group(),cockpit=new T.Group();root.add(body);body.add(cockpit);
  const color=this.material(COLORS[index%COLORS.length]),dark=this.material('#172632'),white=this.material('#fff7dc'),rubber=this.material('#192126'),glass=this.material('#93d6eb');
  this.box(body,[1.15,.2,1.8],[0,.32,0],color);this.box(body,[.88,.22,.7],[0,.53,.56],color);this.box(body,[1.5,.12,.14],[0,.28,1.05],dark);this.box(body,[1.4,.12,.16],[0,.55,-.9],color);
  this.box(body,[.55,.42,.48],[0,.64,-.18],dark);this.box(body,[.12,.26,.6],[-.53,.56,.1],white);this.box(body,[.12,.26,.6],[.53,.56,.1],white);
  const helmetG=new T.SphereGeometry(.23,12,10);this.resources.push(helmetG);const helmet=new T.Mesh(helmetG,white);helmet.position.set(0,1.02,-.17);body.add(helmet);this.box(body,[.35,.11,.12],[0,1.03,.02],dark);
  const wheelGeo=new T.CylinderGeometry(WHEEL_RADIUS_M,WHEEL_RADIUS_M,.19,12);this.resources.push(wheelGeo);const wheels:T.Group[]=[];
  for(const x of [-.68,.68])for(const z of [-.6,.64]){const pivot=new T.Group(),tire=new T.Mesh(wheelGeo,rubber);tire.rotation.z=Math.PI/2;pivot.position.set(x,.25,z);pivot.add(tire);body.add(pivot);wheels.push(pivot)}
  this.box(cockpit,[.86,.13,.34],[0,.60,.65],dark);this.box(cockpit,[.28,.04,.13],[0,.69,.56],glass);
  const steeringGeo=new T.TorusGeometry(.14,.023,6,20);this.resources.push(steeringGeo);const steering=new T.Mesh(steeringGeo,dark);steering.position.set(0,.65,.42);steering.rotation.x=-.5;cockpit.add(steering);
  const smoke:T.Mesh[]=[];const smokeGeo=new T.SphereGeometry(.18,6,5);this.resources.push(smokeGeo);const smokeMat=this.material('#d8dece',true);for(let i=0;i<8;i++){const m=new T.Mesh(smokeGeo,smokeMat);root.add(m);smoke.push(m)}
  const marker=this.box(root,[.13,.035,.35],[0,.045,1.5],white);marker.name='activity-kart-you';
  return {root,body,wheels,smoke,cockpit,number:marker,steering,resources:this.resources.slice(resourceStart)};
 }
 frame(props:readonly RoomLayoutProp[],states:readonly ActivitySnapshot[],nowMs:number,offsetX=0,offsetZ=0,heightAt:(x:number,z:number)=>number=()=>0,localId:string|null=null,firstPerson=false,people?:ReadonlyMap<string,T.Object3D>){
  const live=new Set<string>();
  for(const state of states){const game=state.kart,prop=game&&props.find(p=>p.id===state.propId);if(!game||!prop)continue;live.add(prop.id);let track=this.tracks.get(prop.id);if(!track){track={root:new T.Group(),cars:new Map()};track.root.name='activity-kart-racers';this.scene.add(track.root);this.tracks.set(prop.id,track)}
   track.root.position.set(prop.x+offsetX,heightAt(prop.x,prop.z)+GROUND_LIFT_M,prop.z+offsetZ);track.root.rotation.y=prop.rotation;
   for(const [id,racer]of Object.entries(game.racers)){let car=track.cars.get(id);if(!car){car=this.car(state.players.findIndex(p=>p.sessionId===id));car.root.name='activity-kart-car-'+id;track.root.add(car.root);track.cars.set(id,car)}const pose=kartVisualPose(racer,nowMs);car.root.position.set(pose.x,0,pose.z);car.root.rotation.y=pose.yawRad;car.body.rotation.z=pose.rollRad;car.steering.rotation.z=-pose.steerRad;car.number.visible=id===localId;car.cockpit.visible=true;
    const ownEyes=firstPerson&&id===localId;car.body.children.forEach(child=>{if(child instanceof T.Mesh&&child.position.y>.95)child.visible=!ownEyes});
    car.wheels.forEach((wheel,i)=>{wheel.rotation.y=i%2===1?pose.steerRad:0;wheel.children[0].rotation.x=nowMs*.001*racer.speedMps/WHEEL_RADIUS_M});
    car.smoke.forEach((m,i)=>{m.visible=pose.driftAmount>0;const age=((nowMs/550+i/8)%1);m.position.set((i%2?1:-1)*(.65+age*.5),.12+age*.5,-.65-age*2);m.scale.setScalar(.4+age*1.8)});
    const person=people?.get(id);if(person)person.visible=false;
   }
   for(const [id,car]of track.cars)if(!game.racers[id]){this.releaseCar(car);track.cars.delete(id)}
  }
  for(const [id,track]of this.tracks)if(!live.has(id)){for(const car of track.cars.values())this.releaseCar(car);track.root.removeFromParent();this.tracks.delete(id)}
 }
 private releaseCar(car:Car){car.root.removeFromParent();const owned=new Set(car.resources);for(const r of owned)r.dispose();this.resources=this.resources.filter(r=>!owned.has(r))}
 position(id:string){for(const track of this.tracks.values()){const car=track.cars.get(id);if(car)return car.root.getWorldPosition(new T.Vector3())}return undefined}
 dispose(){for(const t of this.tracks.values())t.root.removeFromParent();this.tracks.clear();for(const r of this.resources)r.dispose();this.resources=[]}
}
