import assert from "node:assert/strict";
import test from "node:test";
import { generateGardenTown, generateResidentialVillage } from "@gammyverse/shared";
import { AmbientClock, atmosphere } from "./ambient";
import { AmbientSites, siteKind } from "./sites";
import { readEnvironmentSettings } from "../../settings/environmentSettings";

test("ambient effects share weather and respect manual choices, power saver and reduced motion",()=>{
  const defaults=readEnvironmentSettings("bad");
  assert.deepEqual(defaults,{quality:"auto",weather:"auto",lighting:"cycle"});
  const choice=readEnvironmentSettings('{"quality":"ultra","weather":"rain","lighting":"night"}');
  const frame=atmosphere(42,choice,1,true,false);
  assert.equal(frame.night,1);
  assert.equal(frame.rain,1);
  assert.equal(frame.budget,600);
  assert.equal(atmosphere(42,choice,1,true,true).budget,20);
  assert.equal(atmosphere(42,choice,1,false,false).enabled,false);
  assert.equal(atmosphere(0,defaults,1,true,false).night,0);
  assert.equal(atmosphere(900,defaults,1,true,false).night,1);
});

test("auto backs off under sustained load, ignores pauses and recovers gradually",()=>{
  const clock=new AmbientClock();
  let t=0;
  for(let i=0;i<180;i++)clock.sample(t+=32,true,false);
  assert.equal(clock.sample(t+=2000,true,false).level,0);
  for(let i=0;i<510;i++)clock.sample(t+=16,true,false);
  assert.equal(clock.sample(t+=200,true,false).level,1);
  assert.equal(clock.sample(t,false,false).enabled,false);
});

test("old saved layouts supply visible ambient sites with no mutation or new fields",()=>{
  const index=new AmbientSites();
  assert.equal(siteKind("gv-coffee-table-white"),undefined);
  assert.equal(siteKind("gv-drink-coffee-cream"),"coffee");
  for (const generate of [generateResidentialVillage,generateGardenTown]) {
    const {layout}=generate({totalPeople:20,teamCount:2,peoplePerTeam:10,seed:7,language:"en"});
    const raw=JSON.stringify(layout), restored=JSON.parse(raw);
    const tree=layout.props.find(p=>siteKind(p.asset)==="tree")!;
    const sites=index.visible(restored,tree.x,tree.z,25,24);
    assert.ok(sites.length<=24 && sites.some(site=>site.kind==="tree"));
    assert.equal(sites,index.visible(restored,tree.x,tree.z,25,24));
    const river=layout.floors!.find(p=>p.look==="water")!;
    assert.ok(index.visible(restored,river.x,river.z,20,200).some(site=>site.kind==="water"));
    assert.equal(JSON.stringify(restored),raw);
    assert.deepEqual(index.visible(undefined,0,0,30,50),[]);
  }
});

test("the animated windmill mask leaves the stone base and front door attached", async () => {
  const { boxModelGeometry } = await import("../../assets/boxModels/boxModels");
  const geometry=boxModelGeometry("gv-windmill-green");
  const mean=geometry.getAttribute("artMean"), position=geometry.getAttribute("position");
  let blades=0;
  for(let i=0;i<position.count;i++) {
    if(Math.round(mean.getW(i)*255)!==192) continue;
    blades++;
    assert.ok(position.getY(i)>=22/32 && position.getZ(i)>=17.5/32);
  }
  assert.ok(blades>0);
});
