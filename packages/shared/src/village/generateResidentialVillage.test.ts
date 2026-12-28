import assert from 'node:assert/strict';
import test from 'node:test';
import { generateResidentialVillage } from './generateResidentialVillage.js';
import { readRoomLayout } from '../roomLayout.js';
import { teamHouses } from './teamHouses.js';
import { countMeetingRoomSeats } from '../meetingRoomCapacity.js';
test('new villages have personal rooms and separate team and civic spaces',()=>{
 const {layout,issues,leftOut}=generateResidentialVillage({totalPeople:20,teamCount:3,peoplePerTeam:7,language:'en'});
 assert.deepEqual(issues,[]);assert.deepEqual(leftOut,[]);
 const privateRooms=layout.zones.filter(z=>z.kind==='private');
 assert.equal(privateRooms.length,20);assert.ok(privateRooms.every(z=>z.width===5&&z.depth===5));
 assert.equal(teamHouses(layout).length,3);
 for(let team=1;team<=3;team++){assert.ok(layout.zones.some(z=>z.id===`team-${team}-table`));assert.ok(layout.zones.some(z=>z.id===`team-${team}-lounge`));}
 for(const id of ['village-hall','village-meeting','village-park','village-sports','village-cafe'])assert.ok(layout.zones.some(z=>z.id===id),id);
 assert.equal(layout.ground?.look,'grass');assert.ok(!layout.zones.some(z=>z.id==='town-square'));
 assert.ok(layout.floors?.some(floor=>floor.look==='water'), 'original village river remains');
 assert.ok(layout.floors?.some(floor=>floor.rise!==undefined), 'original village terraces remain');
 assert.ok(layout.zones.some(zone=>zone.name==='Food market'), 'original village amenity designs remain');
 assert.ok(!layout.floors?.some(floor=>floor.color==='#414b55'), 'village paths retain their original palette');
 assert.equal(countMeetingRoomSeats(layout.zones,layout.props)['village-hall'],20);
 const saved=readRoomLayout({layout});for(const k of ['props','zones','walls','floors'] as const)assert.equal(saved[k]!.length,layout[k]!.length,k);
});
import { campusWorldFromConfig } from '../index.js';
import { makeWalkGrid, walkGridAround, walkGridPosition } from '../walkGrid.js';
import { MAP_LIMITS } from '../mapLimits.js';
import { isTenTeamVillage } from './tenTeams/rooms.js';
test('village gardens preserve routes to all private and public rooms',()=>{
 const {layout}=generateResidentialVillage({teamCount:2,peoplePerTeam:10});
 const grid=makeWalkGrid(campusWorldFromConfig({version:1,layout})),reached=new Set<number>(),next=[...walkGridAround(grid,layout.spawnPoint!,1)];
 while(next.length){const i=next.pop()!,c=i%grid.columns;if(i<0||i>=grid.blocked.length||reached.has(i)||grid.blocked[i])continue;reached.add(i);if(c>0)next.push(i-1);if(c<grid.columns-1)next.push(i+1);next.push(i-grid.columns,i+grid.columns);}
 const points=[...reached].map(i=>walkGridPosition(grid,i));
 for(const room of layout.zones)assert.ok(points.some(p=>Math.abs(p.x-room.x)<room.width/2-.5&&Math.abs(p.z-room.z)<room.depth/2-.5),room.id);
});
test('new village capacities and paired markers survive larger companies',()=>{
 for(const [teamCount,peoplePerTeam,totalPeople] of [[10,14,140],[245,5,1000],[250,4,990]] as const){
 const {layout}=generateResidentialVillage({teamCount,peoplePerTeam,totalPeople});
 assert.equal(isTenTeamVillage(layout),totalPeople===140);
 for(const k of ['props','floors','walls','doors','zones'] as const)assert.ok(layout[k]!.length<=MAP_LIMITS[k],k);
 assert.equal(teamHouses(layout).reduce((n,h)=>n+h.desks.length,0),totalPeople);
 }
});
import { tenTeamVillageEntries } from "./tenTeams/entries.js";
test("all paired village navigation entries exist",()=>{const {layout}=generateResidentialVillage({teamCount:10,peoplePerTeam:14});const entries=tenTeamVillageEntries(layout);assert.equal(entries.length,10);assert.ok(entries.every(e=>e.meetingEntry));});
import { isTerrainTooDetailed } from '../surfaces/terrainBlockers.js';
test('new villages fit the persisted terrain budget without losing their river and terraces', () => {
 for (const seed of [3,7,12]) for (const totalPeople of [140,150]) {
  const { layout } = generateResidentialVillage({teamCount:10,peoplePerTeam:Math.ceil(totalPeople/10),totalPeople,seed});
  assert.equal(isTerrainTooDetailed(layout),false,`${totalPeople}/${seed}`);
  assert.ok(layout.floors?.some(f=>f.look==='water'),'river retained');
  assert.ok(layout.floors?.some(f=>f.rise!==undefined),'terraces retained');
  const saved=readRoomLayout({layout});
  assert.equal(isTerrainTooDetailed(saved),false,`saved ${totalPeople}/${seed}`);
 }
});
test('residential villages keep every private room and meeting seat for fifteen to thirty people per team', () => {
  for (const [teamCount, peoplePerTeam] of [[10, 15], [11, 24], [20, 30]] as const) {
    const people = teamCount * peoplePerTeam;
    const { layout } = generateResidentialVillage({ teamCount, peoplePerTeam, totalPeople: people, seed: 7 });
    const saved = readRoomLayout({ layout });
    assert.equal(saved.zones.filter(zone => zone.kind === 'private').length, people);
    const seats = countMeetingRoomSeats(saved.zones, saved.props);
    for (let team = 1; team <= teamCount; team++) assert.equal(seats[`team-${team}-table`], peoplePerTeam);
  }
});
