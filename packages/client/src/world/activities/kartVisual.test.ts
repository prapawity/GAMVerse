import test from 'node:test';
import assert from 'node:assert/strict';
import { kartVisualPose, kartCameraPose } from './kartVisual';
import type { ActivitySnapshot, RoomLayoutProp } from '@gammyverse/shared';
const racer={x:-12,z:0,yawRad:0,speedMps:8,steering:1,drifting:true,velocityYawRad:.4,lap:0,checkpoint:0,atMs:1000};
const state={kind:'kart',propId:'track',players:[{sessionId:'a',name:'A'}],kart:{racers:{a:racer},atMs:1000}} as unknown as ActivitySnapshot;
const prop={id:'track',asset:'activity-kart',x:10,z:20,rotation:Math.PI/2,width:32,depth:44} as RoomLayoutProp;
test('kart cornering leans into the steering and drift emits visible slip',()=>{const p=kartVisualPose(racer,1050);assert.ok(p.rollRad<0);assert.ok(p.driftAmount>0);assert.ok(p.z>0);assert.ok(p.z<1);assert.ok(kartVisualPose({...racer,drifting:false,steering:0},1050).driftAmount===0)});
test('kart extrapolation stops after100ms and does not move a finished racer',()=>{assert.deepEqual(kartVisualPose(racer,1200),kartVisualPose(racer,1900));assert.equal(kartVisualPose({...racer,finishedMs:1020},1100).z,0)});
test('cockpit and chase follow rotated server car rather than the parked avatar',()=>{const chase=kartCameraPose({state,prop,sessionId:'a',aspect:1.6});const eyes=kartCameraPose({state,prop,sessionId:'a',aspect:1.6,firstPerson:true});assert.ok(chase&&eyes);assert.ok(chase.position.y>eyes.position.y);assert.ok(eyes.lookAt.x>eyes.position.x);assert.ok(Math.abs(eyes.position.z-32)<1);assert.equal(kartCameraPose({state,prop,sessionId:'absent',aspect:1}),undefined)});

import { kartVisiblePeople } from './kartPeople';
import { KartWorld } from './KartWorld';
import * as T from 'three';
test('a driver is drawn once in their kart and returns to ordinary presence on leaving',()=>{const people=new Map([['a',{}],['b',{}]]);assert.deepEqual([...kartVisiblePeople(people,[state]).keys()],['b']);assert.equal(kartVisiblePeople(people,[]),people)});
test('kart model hides parked driver and removes race cars on leave',()=>{const scene=new T.Scene(),world=new KartWorld(scene),person=new T.Group();world.frame([prop],[state],1050,0,0,()=>0,'a',false,new Map([['a',person]]));assert.equal(person.visible,false);const car=scene.getObjectByName('activity-kart-car-a');assert.ok(car);assert.ok(world.position('a'));world.frame([prop],[],1100);assert.equal(scene.getObjectByName('activity-kart-car-a'),undefined);world.dispose()});

import { activitySpriteParts } from '../map2d/map2dActivityParts';
import { footballProjection } from '../map2d/footballProjection';
import { worldToScreen } from '../map2d/map2dProjection';
test('the race floor is one flat layer with controls below its mobile bounds',()=>{assert.deepEqual(activitySpriteParts('activity-kart'),['surface']);const p=footballProjection({center:{x:0,z:0},widthPx:390,heightPx:844,pxPerM:20,dpr:1},prop,220);for(const x of [-16,16])for(const z of [-22,22]){const q=worldToScreen(p,{x:prop.x+z,z:prop.z-x});assert.ok(q.y>=145);assert.ok(q.y<624)}});

test('the cockpit camera stays above and behind the low steering wheel',()=>{const eyes=kartCameraPose({state,prop,sessionId:'a',aspect:1.6,firstPerson:true,nowMs:1050})!;assert.ok(eyes.position.y>1.3);const base=kartCameraPose({state,prop,sessionId:'a',aspect:1.6,firstPerson:true,nowMs:1000})!;assert.ok(Math.hypot(eyes.position.x-base.position.x,eyes.position.z-base.position.z)>.3)});

test('leaving a race disposes the car meshes and rematch reuses its existing cars',()=>{const scene=new T.Scene(),world=new KartWorld(scene);world.frame([prop],[state],1000);const car=scene.getObjectByName('activity-kart-car-a')!,geometries=new Set<T.BufferGeometry>();car.traverse(o=>{if(o instanceof T.Mesh)geometries.add(o.geometry)});let disposed=0;for(const g of geometries)g.addEventListener('dispose',()=>disposed++);world.frame([prop],[state],1100);assert.equal(scene.getObjectByName('activity-kart-car-a'),car);assert.equal(disposed,0);world.frame([prop],[],1200);assert.equal(disposed,geometries.size);world.dispose()});
