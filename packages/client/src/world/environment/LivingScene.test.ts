import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { LivingScene, ENVIRONMENT_MAX_INSTANCES } from './LivingScene';

test('ambient scene keeps a hard instance budget and releases its scene objects',()=>{
  const scene=new THREE.Scene(), living=new LivingScene(scene);
  const frame={time:2,level:3,windX:.7,windZ:.2,night:.6,dusk:.2,rain:.8,fog:.2,budget:100,hz:15,enabled:true} as const;
  const sites=Array.from({length:500},(_,i)=>({kind:'tree' as const,x:i%10,z:Math.floor(i/10),y:0,width:2,depth:2,rotation:0,seed:i/500,asset:'tree'}));
  living.update(frame,sites,0,0,()=>0);
  assert.ok(living.count<=frame.budget && living.count<=ENVIRONMENT_MAX_INSTANCES);
  assert.ok(living.count>0);
  living.update({...frame,enabled:false},sites,0,0,()=>0);
  assert.equal(living.count,0);
  living.dispose(); assert.equal(scene.children.length,0);
});

test('ambient scene reuses geometry and matrices across updates',()=>{
  const scene=new THREE.Scene(), living=new LivingScene(scene);
  const frame={time:1,level:1,windX:0,windZ:0,night:0,dusk:0,rain:0,fog:0,budget:100,hz:8,enabled:true} as const;
  const site={kind:'coffee' as const,x:0,z:0,y:0,width:1,depth:1,rotation:0,seed:.5,asset:'coffee'};
  living.update(frame,[site],0,0,()=>0);
  const mesh=scene.children[0] as THREE.InstancedMesh, geometry=mesh.geometry, matrix=mesh.instanceMatrix;
  living.update({...frame,time:1.5},[site],0,0,()=>0);
  assert.equal(mesh.geometry,geometry);assert.equal(mesh.instanceMatrix,matrix);
  assert.ok(living.count>0);
  assert.ok(Array.from(mesh.instanceMatrix.array).every(Number.isFinite));
  living.dispose();
});
test('covered locations suppress rainfall and cloud shadows',()=>{
  const scene=new THREE.Scene(), living=new LivingScene(scene);
  const frame={time:1,level:1,windX:0,windZ:0,night:0,dusk:0,rain:1,fog:0,budget:100,hz:8,enabled:true} as const;
  living.update(frame,[],0,0,()=>0,()=>true);assert.equal(living.count,0);
  living.update(frame,[],0,0,()=>0,()=>false);assert.ok(living.count>0);
  living.dispose();
});
