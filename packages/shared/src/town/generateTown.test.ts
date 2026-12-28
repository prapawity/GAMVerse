import assert from "node:assert/strict";
import test from "node:test";
import { campusWorldFromConfig } from "../index.js";
import { MAP_LIMITS } from "../mapLimits.js";
import { countMeetingRoomSeats } from "../meetingRoomCapacity.js";
import { readRoomLayout } from "../roomLayout.js";
import { makeWalkGrid, walkGridAround, walkGridPosition } from "../walkGrid.js";
import { generateTown, TOWN_MAX_PEOPLE } from "./generateTown.js";

test("Town gives every person a separate 5 by 5 office and survives persistence", () => {
  const inputs = { teamCount: 2, peoplePerTeam: 4, totalPeople: 7, teamNames: ["ออกแบบ", "Sales"], seed: 4, language: "th" as const };
  const { layout, issues, leftOut } = generateTown(inputs);
  assert.deepEqual(issues, []);
  assert.deepEqual(leftOut, []);
  const rooms = layout.zones.filter(zone => zone.kind === "private");
  assert.equal(rooms.length, 7);
  assert.ok(rooms.every(room => room.width === 5 && room.depth === 5));
  assert.ok(rooms.some(room => room.name.startsWith("ออกแบบ")));
  assert.deepEqual(generateTown(inputs).layout, layout);
  const saved = readRoomLayout(JSON.parse(JSON.stringify({ layout })));
  for (const key of ["floors", "walls", "props", "zones", "roadways"] as const) assert.deepEqual(saved[key], layout[key], key);
  assert.deepEqual(saved.doors, layout.doors.map(door => ({ ...door, kind: door.kind ?? "door", leaves: door.leaves ?? 1 })));
});

test("Town streets and corridors reach every private office and shared room", () => {
  for (const peoplePerTeam of [1, 3, 8, 16]) {
    const { layout } = generateTown({ teamCount: 3, peoplePerTeam });
    const world = campusWorldFromConfig({ version: 1, layout }), grid = makeWalkGrid(world);
    const reached = new Set<number>(), next = [...walkGridAround(grid, layout.spawnPoint!, 1)];
    while (next.length) {
      const point = next.pop()!, column = point % grid.columns;
      if (reached.has(point) || grid.blocked[point]) continue;
      reached.add(point);
      if (column > 0) next.push(point - 1);
      if (column < grid.columns - 1) next.push(point + 1);
      if (point >= grid.columns) next.push(point - grid.columns);
      if (point + grid.columns < grid.blocked.length) next.push(point + grid.columns);
    }
    const places = [...reached].map(point => walkGridPosition(grid, point));
    for (const room of layout.zones) assert.ok(places.some(at => Math.abs(at.x - room.x) < room.width / 2 - 0.5 && Math.abs(at.z - room.z) < room.depth / 2 - 0.5), `${peoplePerTeam} people: ${room.id} is reachable`);
  }
});

test("Town fits the persisted limits at both ends of the allowed team sizes", () => {
  for (const [teamCount, peoplePerTeam, totalPeople] of [[245, 5, 1000], [63, 16, 1000], [250, 4, 990], [250, 1, 250]] as const) {
    const { layout, issues } = generateTown({ teamCount, peoplePerTeam, totalPeople });
    assert.deepEqual(issues, []);
    assert.equal(layout.zones.filter(zone => zone.kind === "private").length, totalPeople);
    for (const key of ["props", "zones", "walls", "doors", "floors", "roadways"] as const) assert.ok(layout[key]!.length <= MAP_LIMITS[key], `${key}: ${layout[key]!.length}`);
    assert.ok(layout.dimensions!.width <= 1000 && layout.dimensions!.depth <= 1000);
  }
  assert.throws(() => generateTown({ teamCount: 100, peoplePerTeam: 16, totalPeople: TOWN_MAX_PEOPLE + 1 }), RangeError);
  assert.throws(() => generateTown({ teamCount: 0, peoplePerTeam: 4 }), RangeError);
});

test("Town has distinct team lounges, bookable team meetings and civic recreation", () => {
  const {layout}=generateTown({teamCount:3,peoplePerTeam:16});
  const seats = countMeetingRoomSeats(layout.zones, layout.props);
  for(let team=1;team<=3;team+=1) {
    assert.equal(layout.zones.find(z=>z.id===`town-team-${team}-meeting`)?.kind,"meeting");
    assert.equal(seats[`town-team-${team}-meeting`], 16);
    assert.equal(layout.zones.find(z=>z.id===`town-team-${team}-lounge`)?.kind,"place");
  }
  for(const id of ["town-hall","town-meeting","town-park","town-sports"]) assert.ok(layout.zones.some(z=>z.id===id),id);
  assert.equal(seats["town-hall"], 48);
  assert.equal(seats["town-meeting"], 24);
  assert.throws(()=>generateTown({teamCount:250,peoplePerTeam:4,totalPeople:1000}),RangeError);
});

test("new Towns have collaborative team desks and furnished urban civic spaces", () => {
  const { layout, issues, leftOut } = generateTown({ teamCount: 2, peoplePerTeam: 10 });
  assert.deepEqual(issues, []);
  assert.deepEqual(leftOut, []);
  const within = (zone: typeof layout.zones[number], prop: typeof layout.props[number]) => Math.abs(zone.x - prop.x) < zone.width / 2 && Math.abs(zone.z - prop.z) < zone.depth / 2;
  for (const zone of layout.zones.filter(zone => zone.id.endsWith("-lounge"))) {
    const reception = layout.props.filter(prop => within(zone, prop));
    assert.ok(reception.filter(prop => prop.asset.startsWith("gv-sofa-")).length >= 2, "conversation sofas per team");
    for (const asset of ["gv-coffee-table-birch", "gv-rug-round-teal", "gv-coffee-machine-cream", "gv-lamp-floor-cream"]) assert.ok(reception.some(prop => prop.asset === asset), asset);
    assert.ok(!reception.some(prop => prop.asset.startsWith("gv-desk-")), "reception furniture replaces desk rows");
  }
  for (const asset of ["gv-fountain-large", "gv-kiosk-teal", "gv-lectern-walnut", "gv-speaker-tower-black", "mount-horse", "mount-raptor", "gv-flowers-lavender"]) assert.ok(layout.props.some(prop => prop.asset === asset), asset);
  assert.ok(layout.floors?.some(floor => floor.id.startsWith("town-decor-park-curve")));
});
