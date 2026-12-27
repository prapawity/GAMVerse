import assert from "node:assert/strict";
import { test } from "node:test";
import { createCampusOfficeDraft, generateVillage, readRoomLayout, type RoomLayout, type RoomLayoutZone } from "../index.js";
import { teamNameFromDeskName } from "./teamNames.js";
import { moveOfficeToVillage } from "./moveOffice.js";
import { teamHouses } from "./teamHouses.js";
import { villageProblems } from "./villageRules.js";

const campus = (teamCount: number, peoplePerTeam: number, teamNames?: string[]): RoomLayout =>
  createCampusOfficeDraft({ totalPeople: teamCount * peoplePerTeam, peoplePerTeam, teamCount, seed: 1, ...(teamNames ? { teamNames } : {}) }, "furnished").layout;
const withZones = (layout: RoomLayout, change: (zone: RoomLayoutZone) => RoomLayoutZone): RoomLayout => ({ ...layout, zones: layout.zones.map(change) });
const desks = (layout: RoomLayout) => layout.zones.filter((zone) => zone.kind === "private");
const zone = (layout: RoomLayout, id: string) => layout.zones.find((entry) => entry.id === id);
const byHand = (id: string, x: number, name = "Corner"): RoomLayoutZone => ({ id, name, kind: "private", x, z: 0, width: 4, depth: 4, color: "#fff" });

test("everybody keeps their desk, beside the same colleagues", () => {
  const old = withZones(campus(3, 8, ["Sales", "บัญชี", "Design"]), (entry) => entry.kind === "private" ? { ...entry, ownerUsername: `owner-of-${entry.id}` } : entry), { layout, issues } = moveOfficeToVillage(old);
  assert.deepEqual(issues, []);
  assert.deepEqual(new Set(desks(layout).map((desk) => `${desk.id} ${desk.ownerUsername}`)), new Set(desks(old).map((desk) => `${desk.id} ${desk.ownerUsername}`)));
  for (const [team, name] of [[1, "Sales"], [2, "บัญชี"], [3, "Design"]] as const) {
    const table = layout.zones.find((entry) => entry.kind === "meeting" && entry.name === name)!, own = desks(layout).filter((desk) => desk.id.startsWith(`team-${team}-`));
    assert.equal(own.length, 8);
    for (const desk of own) assert.ok(desk.name.startsWith(name) && Math.hypot(desk.x - table.x, desk.z - table.z) < 25, `${desk.id} is in the house of ${name}`);
  }
  assert.deepEqual(villageProblems(layout), []);
  assert.deepEqual(readRoomLayout({ layout }).zones, layout.zones, "nothing is lost when it is saved");
});

test("desks drawn by hand, names chosen by people and a very large group come along", () => {
  const start = campus(1, 6), many = Array.from({ length: 20 }, (_, i) => byHand(`zone-${i}`, i * 5));
  const old: RoomLayout = { ...start, zones: [...start.zones.map((entry) => entry.id === "team-1-office-03" ? { ...entry, name: "Nok's corner" } : entry), ...many, { ...byHand("zone-b", -5), ownerUsername: "somchai" }] };
  const { layout } = moveOfficeToVillage(old);
  assert.ok(desks(old).every((desk) => zone(layout, desk.id)?.kind === "private"));
  assert.equal(zone(layout, "team-1-office-03")!.name, "Nok's corner");
  assert.equal(zone(layout, "zone-b")!.ownerUsername, "somchai");
  assert.equal(new Set(layout.zones.map((entry) => entry.id)).size, layout.zones.length);
});

test("booked meetings and named rooms keep a room, the others are told where to go", () => {
  const old = withZones(campus(2, 10), (entry) => entry.id === "meeting-south-4" ? { ...entry, name: "Whale" } : entry), rooms = old.zones.filter((entry) => entry.kind === "meeting");
  const { layout, roomFor } = moveOfficeToVillage(old, { bookedRoomIds: new Set(["meeting-north-2"]) });
  assert.equal(zone(layout, "meeting-south-4")?.name, "Whale");
  assert.equal(zone(layout, "meeting-north-2")?.kind, "meeting");
  for (const room of rooms) assert.equal(zone(layout, zone(layout, room.id) ? room.id : roomFor.get(room.id)!)?.kind, "meeting", `${room.id} has a room for its meetings`);
  assert.ok(roomFor.size > 0, "this village has fewer rooms than the campus");
});

test("only what people placed themselves is stored, and an empty office becomes a village too", () => {
  const old = campus(1, 4), mine = { ...old.props[0]!, id: "prop-0f7c" };
  assert.deepEqual(moveOfficeToVillage({ ...old, props: [...old.props, mine] }).stored, [mine]);
  const { layout } = moveOfficeToVillage({ version: 1, props: [], zones: [], walls: [], doors: [] }, { people: 3 });
  assert.equal(desks(layout).length, 3);
  assert.deepEqual(villageProblems(layout), []);
});

test("moving a second time changes nothing about the desks, tables and rooms", () => {
  const once = moveOfficeToVillage(campus(2, 6, ["Sales", "บัญชี"])).layout, twice = moveOfficeToVillage(once), named = (layout: RoomLayout) => layout.zones.filter(({ kind }) => kind !== "place").map(({ id, name }) => `${id} ${name}`).sort();
  assert.deepEqual(named(twice.layout), named(once));
  assert.equal(twice.roomFor.size, 0, "every meeting finds its own room again");
});

test("the houses of a moved office know their team, their ground and their desks", () => {
  // Seed by seed other designs, and with them other floor plans, get a turn.
  for (const seed of [1, 2, 3]) {
    const { layout } = moveOfficeToVillage(campus(5, 9, ["Sales", "บัญชี", "Design", "People", "Legal"]), { seed }), houses = teamHouses(layout);
    assert.deepEqual(houses.map(({ name }) => name), ["Sales", "บัญชี", "Design", "People", "Legal"]);
    houses.forEach(({ desks: own }, team) => assert.deepEqual(own.map(({ zoneId }) => zoneId), Array.from({ length: 9 }, (_, i) => `team-${team + 1}-office-0${i + 1}`)));
  }
});

test("empty offices make full team houses before adding land, and impossible requests fail before generation", () => {
  const old: RoomLayout = { version: 1, props: [], zones: [], walls: [], doors: [] };
  const { layout } = moveOfficeToVillage(old, { people: 17 });
  assert.equal(teamHouses(layout).length, 2);
  assert.ok(desks(layout).length >= 17);
  for (const people of [0, Infinity, 0.1, 99999]) assert.throws(() => moveOfficeToVillage(old, { people }), RangeError);
});

test("moving a paired village recognises numbered dot desk labels and keeps custom labels", () => {
  const source = generateVillage({ teamCount: 10, peoplePerTeam: 14, variant: "ten-teams-fourteen", teamNames: Array(10).fill("Sales") }).layout;
  source.zones.find(zone => zone.id === "team-2-office-1")!.name = "Mali's own desk";
  const { layout } = moveOfficeToVillage(source);
  assert.equal(layout.zones.find(zone => zone.id === "team-1-office-1")!.name, "01 Sales Office 1");
  assert.equal(layout.zones.find(zone => zone.id === "team-2-office-1")!.name, "Mali's own desk");
});

test("desk-to-team labels recognise legacy and compact suffixes without rewriting custom labels", () => {
  assert.equal(teamNameFromDeskName("Sales Office 14"), "Sales");
  assert.equal(teamNameFromDeskName("Sales office 2"), "Sales");
  assert.equal(teamNameFromDeskName("01 Sales · 14"), "01 Sales");
  assert.equal(teamNameFromDeskName("10 ทีมพัฒนา · 1"), "10 ทีมพัฒนา");
  for (const name of ["Mali's corner", "Design Office West", "Office 7", "01 Custom · label", ""]) assert.equal(teamNameFromDeskName(name), null);
});


test("desk suffix parsing keeps ordinary multiword and numeric team names and their spacing", () => {
  for (const [desk, team] of [
    ["Sales Office 14", "Sales"], ["Customer Support   OFFICE  14", "Customer Support"],
    ["North   Design · 2", "North   Design"], ["Sales\tOffice\t3", "Sales"],
    ["123 Office 14", "123"], ["01 02 · 14", "01 02"], ["Office 365 Office 7", "Office 365"],
    ["บัญชี ทีม 2 · 14", "บัญชี ทีม 2"], ["  Design Office 1", "  Design"],
  ]) assert.equal(teamNameFromDeskName(desk!), team);
  for (const custom of ["Design 3", "Sales Office West", "My desk · blue", "Office 14", "· 14", "Sales Office 14A", "Sales Office 14 "]) assert.equal(teamNameFromDeskName(custom), null);
});
