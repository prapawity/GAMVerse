// Golden transitions for the opt-in Rust room. Use the same normalized
// projections as the exporter, including the resolved catalogue decisions.
import { writeFileSync } from "node:fs";
import { buildMapPropsPatch, finishOfficeMap, isRoomWallProp, readRoomLayout, ROOM_PROP_CATALOG, type RoomLayout } from "@gammyverse/shared";
import { classifyMapChange } from "../src/offices/mapChangeImpact.js";
import { affectedDeskOwners } from "../src/offices/deskAssignmentNotices.js";

const root = new URL("../../../rust/office-server/", import.meta.url);
const walls = ROOM_PROP_CATALOG.filter(p => isRoomWallProp(p)).map(p => p.asset).sort();
writeFileSync(new URL("src/map/wall-assets.txt", root), walls.join("\n") + "\n");
const office = "12345678-1234-1234-1234-123456789abc";
const pick = (predicate: (p: typeof ROOM_PROP_CATALOG[number]) => boolean) => ROOM_PROP_CATALOG.find(predicate)!;
const decor = pick(p => !p.collision && !p.interaction && !p.vehicleId && !isRoomWallProp(p));
const item = (id: string, p = decor, x = 0) => ({ id, x, z: 1, width:p.width, depth:p.depth, rotation: 0, collision: !!p.collision, asset:p.asset });
const zone = { id: "desk", kind: "private" as const, name:"Lab", x:4, z:2, width:4, depth:5, color:"#ffffff" };
const floor = { id:"rug", x:1, z:1, width:4, depth:4, look:"grass" as const };
const a = item("a"), b = item("b", decor, 5);
const cases: Partial<RoomLayout>[] = [
  {}, { props:[a] }, { props:[item("a", decor, 3),b] }, { props:[b,a] }, { props:[a] },
  { props:[{...a,collision:true}] }, { props:[item("chair",pick(p=>p.interaction==="sit"))] },
  { props:[{...item("car",pick(p=>!!p.vehicleId)),collision:false}] },
  { props:[{...item("wall",pick(p=>isRoomWallProp(p))),collision:false}] }, {},
  { zones:[zone] }, { zones:[{...zone,name:"Work"}] }, { zones:[{...zone,ownerUsername:"alice"}] },
  { zones:[{...zone,ownerUsername:"bob"}] }, {},
  { floors:[floor] }, { floors:[{...floor,look:"planks"}] }, { floors:[{...floor,look:"water"}] },
  { spawnPoint:{x:12,z:2} }, { walls:[{id:"one",axis:"horizontal",x:0,z:5,length:10,thickness:0.2,height:2.4}] },
];
const frames = cases.map(fields => {
  const layout = readRoomLayout({layout:{version:1, props:[], zones:[], walls:[], doors:[], dimensions:{width:60,depth:60}, ...fields}});
  const {map, seats, vehicles, ghostBlockers} = finishOfficeMap(office,{version:1,layout},{configVersion:7,propsVersion:1,desksVersion:0,layoutKind:"original"});
  return {layout, map, seats, vehicles, ghostBlockers};
});
const transitions = frames.slice(1).map((next, i) => {
  const before = frames[i]!;
  return { ...classifyMapChange(before.layout,next.layout), owners:[...affectedDeskOwners(before.layout,next.layout)].sort(),
    patch:buildMapPropsPatch(before.map.config,next.map.config,i,i+1,7) };
});
writeFileSync(new URL("tests/map-changes.json",root), JSON.stringify({frames:frames.map(({layout:_, ...other})=>other),transitions},null,1)+"\n");
