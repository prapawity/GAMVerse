import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FrameProvider, RoomProvider } from "./frameContext";
import { FrameStore } from "./frameStore";
import { EMPTY_STATE } from "./look/emptyState";
import type { FrameRoom } from "./frameRoom";
import type { Furnish } from "./frameState";
import type { FrameViews, FrameWishes } from "./frameWishes";
import { FurnishPanel } from "./FurnishPanel";
import { catalogPage, CATALOG_INITIAL_ITEMS, CATALOG_MAX_ITEMS } from "./catalogPaging";
Object.assign(globalThis, { React });

test("All catalog mounts one batch rather than every expensive preview", () => {
  let mounted = 0;
  const furnish: Furnish = { room:"Room", kinds:[{id:"all",name:"All"}],kind:"all",find:"",things:Array.from({length:2000},(_,i)=>({id:String(i),name:"Table "+i,size:"1m",picture:null})),placing:null,picked:null,canUndo:false,canRedo:false,changed:false,saving:false,problem:null };
  const html = renderToStaticMarkup(React.createElement(FrameProvider, {
    store:new FrameStore(EMPTY_STATE),wishes:{} as FrameWishes,views:{thing:()=>{mounted++;return null;}} as unknown as FrameViews,
    children:React.createElement(RoomProvider,{value:{phone:false,wide:true,short:false,tight:false,low:false} as FrameRoom},React.createElement(FurnishPanel,{furnish})),
  }));
  assert.equal(mounted,CATALOG_INITIAL_ITEMS);
  assert.equal((html.match(/class="k-page-turner"/g)??[]).length,1);
});
test("catalog pages cover the whole catalog and clamp after search or a size change", () => {
  const seen:number[]=[];
  const pages=catalogPage(2000,6,0).pages;
  for(let page=0;page<pages;page++){
    const view=catalogPage(2000,6,page);
    for(let i=view.from;i<view.to;i++)seen.push(i);
  }
  assert.deepEqual(seen,Array.from({length:2000},(_,i)=>i));
  assert.deepEqual(catalogPage(2,6,333),{page:0,pages:1,from:0,to:2});
  assert.equal(catalogPage(2000,1000,0).to,CATALOG_MAX_ITEMS);
  assert.equal(catalogPage(0,6,100).to,0);
});
