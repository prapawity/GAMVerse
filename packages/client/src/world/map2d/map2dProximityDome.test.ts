import assert from "node:assert/strict";
import test from "node:test";
import { drawMap2dProximityDomes } from "./map2dProximityDome";

test("2D caps use filled 20% surfaces, clipping each overlapping indoor footprint without dashed rings", () => {
 const arcs:number[][]=[],clips:unknown[]=[],alpha:number[]=[],used=new Set<string>();
 const context=new Proxy({} as CanvasRenderingContext2D,{
 get:(_target,key)=>(...args:unknown[])=>{used.add(String(key));if(key==="arc")arcs.push((args as number[]).slice(0,3));if(key==="clip")clips.push(args[0]);if(key==="createRadialGradient")return {addColorStop(){}};},
 set:(_target,key,value)=>{if(key==="globalAlpha")alpha.push(value);return true;}
 });
 drawMap2dProximityDomes(context,{center:{x:0,z:0},pxPerM:10,widthPx:800,heightPx:600,dpr:1},[{key:"own",own:true,shape:{x:2,z:-1,radius:4}},{key:"remote",own:false,shape:{x:-2,z:1,radius:3}}],[{x:1,z:1,width:2,depth:2},{x:1,z:2,width:2,depth:2},{x:999,z:999,width:2,depth:2}]);
 assert.deepEqual(arcs,[[380,310,30],[420,290,40]]);
 assert.deepEqual(alpha,[.2,.2]);
 assert.equal(clips.length,4);
 assert.ok(clips.every(rule=>rule==="evenodd"));
 assert.equal(used.has("fill"),true);
 assert.equal(used.has("stroke"),false);
 assert.equal(used.has("setLineDash"),false);
});
