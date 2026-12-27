import assert from "node:assert/strict";
import test from "node:test";
import { generateVillage } from "@gammyverse/shared";
import { tenTeamPlaces, tenTeamLabels, withTenTeamNames } from "./tenTeamLabels";
import { walkablePlaces } from "./ui/places/walkablePlaces";
import { shownZones, withShownName } from "./ui/places/shownZones";
import { roomsOf } from "./ui/office/bookings";
const names = ["Engineering", "การตลาด", "Sales", "Sales", "Team 5", "Six", "Seven", "Eight", "Nine", "People"];
const { layout } = generateVillage({ teamCount: 10, peoplePerTeam: 14, teamNames: names, variant: "ten-teams-fourteen", seed: 7 });
test("paired village labels separate desks and meetings, with one stable number in each language", () => {
  const en = tenTeamLabels(layout, "en"), th = tenTeamLabels(layout, "th");
  assert.equal(en.size, 20);
  assert.equal(en.get("team-1"), "Team 01 · Engineering");
  assert.equal(en.get("team-1-table"), "Meeting room 01 · Engineering");
  assert.equal(th.get("team-2"), "ทีม 02 · การตลาด");
  assert.equal(th.get("team-2-table"), "ห้องประชุม 02 · การตลาด");
  assert.equal(en.get("team-10-table"), "Meeting room 10 · People");
  assert.equal(en.get("team-5"), "Team 05 · Team 5");
  const groups = tenTeamPlaces(layout);
  assert.equal(groups.length, 10);
  assert.equal(groups[0].officeFloors.some(f => f.id === "team-1-table-floor"), false);
  assert.equal(groups[0].meetingZone?.id, "team-1-table");
});
test("only explicitly paired floors opt into numbered labels, including after the meeting is removed", () => {
  const old = generateVillage({ teamCount: 10, peoplePerTeam: 14, teamNames: names, seed: 7 }).layout;
  assert.equal(tenTeamLabels(old, "en").size, 0);
  assert.equal(withTenTeamNames(old, "en"), old);
  const removed = { ...layout, zones: layout.zones.filter(z => z.id !== "team-1-table") };
  assert.equal(tenTeamLabels(removed, "en").get("team-1"), "Team 01 · Engineering");
  assert.equal(tenTeamLabels(removed, "en").has("team-1-table"), false);
});
test("display labels keep saved names, geometry, destinations and booking IDs", () => {
  const raw = JSON.stringify(layout), shown = withTenTeamNames(layout, "en");
  const places = walkablePlaces(shown, "en"), team = places.find(p => p.id === "team-1")!, meeting = places.find(p => p.id === "team-1-table")!;
  assert.equal(team.name, "Team 01 · Engineering");
  assert.equal(meeting.name, "Meeting room 01 · Engineering");
  assert.notDeepEqual(team.at, meeting.at);
  const zones = shownZones(shown.zones, places, name => "Table " + name);
  assert.equal(zones.find(z => z.id === meeting.id)?.name, meeting.name);
  const rooms = roomsOf({ state: "ready", items: [] }, zones, { "team-1-table": 14 });
  assert.equal(rooms.state === "ready" && rooms.items.find(r => r.id === meeting.id)?.name, meeting.name);
  assert.equal(withShownName({zoneId:meeting.id,zoneName:"01 Engineering"}, zones).zoneName, meeting.name);
  assert.equal(JSON.stringify(layout), raw);
  assert.deepEqual(withTenTeamNames(shown, "en"), shown);
});

test("a renamed meeting keeps its own name while the team name and server ID stay put", () => {
  const custom = { ...layout, zones:layout.zones.map(z => z.id === "team-1-table" ? { ...z,name:"Quarterly budget" } : z) };
  assert.equal(tenTeamLabels(custom,"en").get("team-1"),"Team 01 · Engineering");
  assert.equal(tenTeamLabels(custom,"en").get("team-1-table"),"Meeting room 01 · Quarterly budget");
  assert.equal(tenTeamLabels(withTenTeamNames(custom,"th"),"en").get("team-1-table"),"Meeting room 01 · Quarterly budget");
  assert.equal(custom.zones.find(z=>z.id==="team-1-table")?.name,"Quarterly budget");
});
test("numbered name inputs do not repeat their matching team number and divider", () => {
  const named = generateVillage({teamCount:10,peoplePerTeam:14,teamNames:["01 · Engineering"],variant:"ten-teams-fourteen",seed:7}).layout;
  assert.equal(tenTeamLabels(named,"en").get("team-1"),"Team 01 · Engineering");
  assert.equal(tenTeamLabels(named,"en").get("team-1-table"),"Meeting room 01 · Engineering");
});

test("moved desks and booked meeting rooms retain old IDs and labels by geometry", () => {
  const renamed={...layout,zones:layout.zones.map((zone,index)=>zone.kind==="private"?{...zone,id:`legacy-desk-${index}`} : zone.id==="team-1-table"?{...zone,id:"old-booked-whale"}:zone)};
  assert.equal(tenTeamPlaces(renamed)[0].meetingId,"old-booked-whale");
  assert.equal(tenTeamLabels(renamed,"en").get("team-1"),"Team 01 · Engineering");
  assert.equal(tenTeamLabels(renamed,"en").get("old-booked-whale"),"Meeting room 01 · Engineering");
  assert.equal(renamed.zones.filter(zone=>zone.id.startsWith("legacy-desk-")).length,140);
});
