import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { createProximityDome, createProximityDomeSet } from "./proximityDome";
import { PROXIMITY_DOME } from "./proximityDomeStyle";

test("the continuous hemisphere covers the group with one transparent 20% surface", () => {
 const dome=createProximityDome();
 dome.update(true,{x:4,z:-6,radius:12});
 assert.equal(dome.group.visible,true);
 assert.deepEqual(dome.group.position.toArray(),[4,.03,-6]);
 assert.deepEqual(dome.group.scale.toArray(),[12,12*PROXIMITY_DOME.heightRatio,12]);
 assert.equal(dome.group.children.length,1);
 const cap=dome.group.children[0] as THREE.Mesh<THREE.SphereGeometry,THREE.ShaderMaterial>;
 assert.equal(cap.geometry.type,"SphereGeometry");
 assert.equal(cap.material.opacity,.2);
 assert.equal(cap.material.depthWrite,false);
 assert.equal(cap.material.side,THREE.FrontSide,"render a single surface instead of doubling opacity");
 const p=cap.geometry.getAttribute("position");
 assert.ok(Array.from({length:p.count},(_,i)=>p.getY(i)).every(y=>y>=-1e-6));
 assert.ok(Array.from({length:p.count},(_,i)=>p.getY(i)).some(y=>y>.99));
 dome.update(false,null);
 assert.equal(dome.group.visible,false);
 dome.dispose();
});

test("indoor footprints clip the dome even when the outdoor group overlaps several rooms", () => {
 const dome=createProximityDome(), rooms=[{x:2,z:0,width:3,depth:4},{x:3,z:1,width:3,depth:4},{x:90,z:90,width:4,depth:4}];
 dome.update(true,{x:100,z:50,radius:6},true,rooms,{x:100,z:50});
 const m=(dome.group.children[0] as THREE.Mesh<THREE.SphereGeometry,THREE.ShaderMaterial>).material;
 assert.equal(m.uniforms.roomCount!.value,2);
 assert.deepEqual(m.uniforms.roomOffset!.value.toArray(),[100,50]);
 assert.deepEqual(Array.from(m.uniforms.roomMask!.value.image.data),[2,0,1.5,2,3,1,1.5,2]);
 assert.match(m.fragmentShader,/discard/);
 const old=m.uniforms.roomMask!.value;
 dome.update(true,{x:101,z:50,radius:6},true,rooms,{x:100,z:50});
 assert.equal(m.uniforms.roomMask!.value,old,"walking within the same outdoor room boundaries reuses the mask");
 dome.dispose();
});

test("the set reuses groups, follows terrain and disposes dissolved caps", () => {
 const parent=new THREE.Group(),set=createProximityDomeSet(parent,()=>2);
 set.update([{key:"a",shape:{x:0,z:0,radius:6},own:true},{key:"b",shape:{x:30,z:0,radius:5},own:false}],{x:100,z:50});
 assert.equal(parent.children.length,2);
 const [own,other]=parent.children as THREE.Group[];
 assert.deepEqual(own!.position.toArray(),[100,2.03,50]);
 for(const group of [own!,other!]) assert.equal(((group.children[0] as THREE.Mesh).material as THREE.ShaderMaterial).opacity,.2);
 set.update([{key:"a",shape:{x:1,z:0,radius:6},own:true}],{x:100,z:50});
 assert.equal(parent.children[0],own);
 assert.equal(parent.children.length,1);
 set.dispose();assert.equal(parent.children.length,0);
});
