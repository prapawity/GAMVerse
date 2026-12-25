import assert from "node:assert/strict";
import test from "node:test";
import { artModelDef } from "../artLibrary/index.js";
import { campusWorldFromConfig } from "../index.js";
import { MAP_LIMITS } from "../mapLimits.js";
import { makeWalkGrid, walkGridAround, walkGridPosition, WALK_GRID_STEP_M } from "../walkGrid.js";
import { readRoomLayout } from "../roomLayout.js";
import type { HouseForm } from "./designTypes.js";
import { generateVillage } from "./generateVillage.js";
import { drawHouse, planHouse } from "./houses/drawHouse.js";
import { housePlan } from "./houses/forms.js";
import { HOUSE_DESIGNS } from "./houses/index.js";
import { MapPen } from "./mapPen.js";
import { PLACE_NEEDS } from "./places/index.js";
import { landmarkName } from "./roomNames.js";
import { RoomPen } from "./roomPen.js";
import { seededPick } from "./seededPick.js";
import { teamHouses } from "./teamHouses.js";
import { MAX_TEAM_PEOPLE, planVillage, teamHouseSize, type VillagePlan } from "./villagePlan.js";
import { hiddenSeats, villageProblems } from "./villageRules.js";

/** Teams and people per team, from one person to a company of two hundred. */
const SIZES = [[1, 1], [1, 5], [2, 5], [3, 2], [5, 5], [5, 10], [10, 10], [7, 14], [12, 16], [20, 10]] as const;

for (const [teamCount, peoplePerTeam] of SIZES) {
  test(`a village for ${teamCount} teams of ${peoplePerTeam}: everybody has a desk and can walk everywhere`, () => {
    const { layout, issues } = generateVillage({ teamCount, peoplePerTeam });
    assert.deepEqual([...issues, ...villageProblems(layout)], []);
    assert.equal(layout.zones.filter((zone) => zone.kind === "private").length, teamCount * peoplePerTeam);
    assert.ok(layout.zones.some((zone) => zone.kind === "meeting" && !zone.id.startsWith("team-")), "a meeting room for all");
    for (const kind of ["props", "zones", "walls", "doors", "floors"] as const) assert.ok(layout[kind]!.length <= MAP_LIMITS[kind], `${layout[kind]!.length} ${kind}`);
  });
}

test("the same company always gets the same village, and saving keeps every piece of it", () => {
  const inputs = { teamCount: 4, peoplePerTeam: 6, teamNames: ["ออกแบบ", "Sales"], seed: 3 }, { layout } = generateVillage(inputs);
  assert.deepEqual(generateVillage(inputs).layout, layout);
  const stored = readRoomLayout(JSON.parse(JSON.stringify({ layout })));
  for (const part of ["props", "zones", "walls", "doors", "floors"] as const) assert.equal(stored[part]!.length, layout[part]!.length, part);
  assert.deepEqual(stored.floors, layout.floors);
  assert.ok(layout.zones.some((zone) => zone.id === "team-1-office-1" && zone.name.startsWith("ออกแบบ")), "desks keep the ids that claimed desks are stored under");
});

test("the rules notice bad maps", () => {
  const { layout } = generateVillage({ teamCount: 1, peoplePerTeam: 5 }), chair = layout.props.find((prop) => prop.asset.startsWith("gv-chair-office"))!, desk = layout.props.find((prop) => prop.asset.startsWith("gv-desk"))!;
  const problems = (change: Partial<typeof layout>) => villageProblems({ ...layout, ...change }).join("\n");
  assert.match(problems({ props: [...layout.props, { ...desk, id: "twin", x: desk.x + 0.5 }] }), /overlaps/);
  assert.match(problems({ props: layout.props.filter((prop) => prop !== chair) }), /has 0 seats instead of 1/);
  assert.match(problems({ doors: [] }), /nobody can get into team-1-office-1/);
  const door = layout.doors.find((item) => item.id.startsWith("team-1"))!, wall = layout.walls.find((item) => item.id === door.wallId)!;
  assert.match(problems({ props: [...layout.props, { ...desk, id: "plug", x: wall.x + door.offset, z: wall.z + 0.6 }] }), /blocks the doorway/);
});

const FORMS: readonly HouseForm[] = ["row", "middle", "step", "court", "islands"], TEAM_SIZES = Array.from({ length: MAX_TEAM_PEOPLE }, (_, i) => i + 1);
/** One house alone on grass, with a trail on both sides of it. */
function houseAlone(design: (typeof HOUSE_DESIGNS)[number], people: number, round: number, mirrored: boolean) {
  const LANE_M = 4, AROUND_M = 16, map = new MapPen(), { width, depth } = teamHouseSize(people), laneZ = depth / 2 + LANE_M, trail = (side: number) => ({ kind: "trail" as const, area: { x: side * (width / 2 + 2), z: 0, width: 1.7, depth: 30 } });
  const house = planHouse({ id: "team-1", name: "Sales", deskWord: "Office", lot: { kind: "team", index: 0, row: 0, level: 0, laneZ, area: { x: 0, z: 0, width, depth } }, people, design, round, mirrored }, [trail(-1), trail(1)]);
  drawHouse(map, seededPick(people), house, laneZ - 1);
  return { layout: map.layout({ width: Math.ceil(width) + AROUND_M, depth: Math.ceil(depth) + AROUND_M }, ["grass"], { x: 0, z: laneZ + 1 }), issues: map.issues };
}

test("every house design works in every floor plan, for one person and for sixteen", () => {
  const wrong: string[] = [];
  HOUSE_DESIGNS.forEach((design, d) => FORMS.forEach((form, f) => TEAM_SIZES.forEach((people) => {
    // Each design is tried with a quarter of the sizes in each plan; the first and the last design with all.
    if ((people + d + f) % 4 && people !== 1 && people !== MAX_TEAM_PEOPLE && d > 0) return;
    const round = (people + f) % design.looks.length, { layout, issues } = houseAlone({ ...design, looks: design.looks.map((look) => ({ ...look, form })) }, people, round, (people + d) % 2 === 1);
    for (const problem of [...issues, ...villageProblems(layout)]) wrong.push(`${design.id}, ${form}, ${people} people: ${problem}`);
  })));
  assert.deepEqual(wrong, []);
});

test("the floor plans differ, and each stays on the ground of its lot", () => {
  const REACH_M = 1.4, WAY_M = 1.2;
  for (const form of FORMS) for (const people of TEAM_SIZES) {
    const plan = housePlan(form, people), { width, depth } = teamHouseSize(people), name = `${form} for ${people}`, right = (rect: { x: number; width: number }) => rect.x + rect.width;
    assert.equal(plan.places.length, people, name);
    assert.ok(Math.abs(plan.parts.reduce((sum, part) => sum + part.width, 0) - width) < 0.01 && plan.parts.every((part) => part.depth <= depth + REACH_M + 0.01), `${name} keeps to its lot`);
    const inside = [...plan.places, plan.corner, ...plan.middles];
    inside.forEach((a, i) => { for (const b of inside.slice(i + 1)) assert.ok(right(a) <= b.x + 0.01 || right(b) <= a.x + 0.01 || a.z + a.depth <= b.z + 0.01 || b.z + b.depth <= a.z + 0.01, `${name}: two parts share ground`); });
    for (const { depth: way } of plan.middles) assert.ok(way >= WAY_M, `${name} has wide ways`);
  }
  const outline = (form: HouseForm) => JSON.stringify([housePlan(form, 10).parts, housePlan(form, 10).places]);
  assert.equal(new Set(FORMS.map(outline)).size, FORMS.length);
});

test("a company with more teams than designs gets no house twice", () => {
  const { layout } = generateVillage({ teamCount: 2 * HOUSE_DESIGNS.length, peoplePerTeam: 10 }), first = 1, again = first + HOUSE_DESIGNS.length;
  const shell = (team: number) => JSON.stringify([layout.floors!.find(({ id }) => id === `team-${team}-floor`)!.color, layout.walls.find(({ id }) => id === `team-${team}-wall-n`)!.color]);
  for (let team = first; team < again; team += 1) assert.notEqual(shell(team), shell(team + HOUSE_DESIGNS.length), `team ${team} and ${team + HOUSE_DESIGNS.length} have other colours`);
  HOUSE_DESIGNS.forEach((design, i) => { assert.ok(design.looks.length > 1 && design.looks[0]!.form !== design.looks[1]!.form, `${design.id} has a second look with another plan`); assert.notEqual(design.looks[0]!.form, HOUSE_DESIGNS[(i + 1) % HOUSE_DESIGNS.length]!.looks[0]!.form, `${design.id} and its neighbour have different plans`); });
});

test("a whole house is found again on a saved map, with the name of its team and every desk", () => {
  const teamNames = Array.from({ length: 12 }, (_, i) => `Team no. ${i + 1}`), { layout } = generateVillage({ teamCount: 12, peoplePerTeam: 9, teamNames }), houses = teamHouses(readRoomLayout(JSON.parse(JSON.stringify({ layout }))));
  assert.deepEqual(houses.map(({ name }) => name), teamNames);
  const contains = (area: { x: number; z: number; width: number; depth: number }, zone: typeof area) => Math.abs(zone.x - area.x) + zone.width / 2 <= area.width / 2 + 0.01 && Math.abs(zone.z - area.z) + zone.depth / 2 <= area.depth / 2 + 0.01;
  for (const house of houses) {
    assert.deepEqual(house.desks.map(({ zoneId, number }) => `${zoneId} ${number}`), Array.from({ length: 9 }, (_, i) => `${house.id}-office-${i + 1} ${i + 1}`));
    for (const zone of layout.zones) assert.equal(contains(house.area, zone), zone.id.startsWith(`${house.id}-`), `${zone.id} and ${house.id}`);
    for (const { seat, desk, zoneId } of house.desks) assert.ok(seat && desk, `${zoneId} has a chair at a desk`);
  }
  assert.deepEqual(teamHouses({ zones: layout.zones, props: layout.props }), [], "other maps have no such houses");
});

test("a room has a number only when there is another one like it, and is called after its landmark", () => {
  for (const language of ["en", "th"] as const) for (const [teamCount, peoplePerTeam] of [[1, 5], [5, 10], [10, 10], [20, 10]] as const) {
    const { layout } = generateVillage({ teamCount, peoplePerTeam, language }), names = layout.zones.filter(({ id }) => !id.startsWith("team-")).map(({ name }) => name);
    assert.equal(new Set(names).size, names.length, "no two rooms share a name");
    for (const name of names) { const [, plain, number] = /^(.+) (\d+)$/.exec(name) ?? []; if (number) assert.ok(names.includes(`${plain} ${number === "1" ? 2 : 1}`), `${name} is not the only one`); }
  }
  for (const { design } of PLACE_NEEDS) {
    const names = design.looks.map((_, look) => {
      const map = new MapPen();
      design.draw(new RoomPen(map, "room", { x: 0, z: 0, width: design.maxWidth, depth: 9 }, seededPick(1)), { doorX: design.maxWidth / 2, look });
      return landmarkName(design.id, map.props);
    });
    if (!["meeting-small", "talk-room", "meeting-large"].includes(design.id)) continue;
    names.forEach((name, look) => assert.ok(name, `look ${look} of ${design.id} has a landmark with a name`));
    for (const language of ["en", "th"] as const) assert.equal(new Set(names.map((name) => name![language])).size, names.length, `the looks of ${design.id} have different names`);
  }
});

test("everybody who sits at the table of a team hears the meeting", () => {
  const FROM_TABLE_M = 2.2, inside = (area: { x: number; z: number; width: number; depth: number }, { x, z }: { x: number; z: number }) => Math.abs(x - area.x) <= area.width / 2 && Math.abs(z - area.z) <= area.depth / 2;
  for (const peoplePerTeam of [1, 3, 4, 9, 16]) {
    const { zones, props, floors } = generateVillage({ teamCount: 24, peoplePerTeam }).layout;
    for (const { id, area, tableId } of teamHouses({ zones, props, floors })) {
      const own = zones.filter((zone) => zone.id.startsWith(`${id}-`)), table = own.find((zone) => zone.id === tableId)!, seats = props.filter((prop) => artModelDef(prop.asset)?.seat !== undefined && inside(area, prop));
      const tops = props.filter((prop) => /^gv-([a-z]+-)?(table|desk)-/.test(prop.asset) && inside(table, prop));
      assert.ok(tops.length && seats.some((seat) => inside(table, seat)), `${id} has a table with chairs`);
      for (const seat of seats) if (!own.some((zone) => inside(zone, seat))) assert.ok(tops.every((top) => Math.hypot(top.x - seat.x, top.z - seat.z) > FROM_TABLE_M), `${seat.asset} in ${id} belongs to the table, for ${peoplePerTeam} people`);
    }
  }
});

test("a locked meeting at the table of a team shuts nobody out from the desks", () => {
  for (const [teamCount, peoplePerTeam] of [[24, 3], [14, 5], [8, 8], [10, 10], [6, 16]] as const) {
    const { layout } = generateVillage({ teamCount, peoplePerTeam }), world = campusWorldFromConfig({ version: 1, layout }), grid = makeWalkGrid(world);
    // Everybody keeps the width of a person away from a locked room.
    const locked = layout.zones.filter(({ id }) => /^team-\d+-table$/.test(id)), closed = (at: { x: number; z: number }) => locked.some((zone) => Math.abs(at.x - zone.x) < zone.width / 2 + world.playerRadius && Math.abs(at.z - zone.z) < zone.depth / 2 + world.playerRadius);
    const reached = new Set<number>(), next = [...walkGridAround(grid, layout.spawnPoint!, 1)];
    while (next.length) {
      const point = next.pop()!, column = point % grid.columns;
      if (reached.has(point) || grid.blocked[point] || closed(walkGridPosition(grid, point))) continue;
      reached.add(point);
      if (column > 0) next.push(point - 1);
      if (column < grid.columns - 1) next.push(point + 1);
      if (point >= grid.columns) next.push(point - grid.columns);
      if (point + grid.columns < grid.blocked.length) next.push(point + grid.columns);
    }
    const places = [...reached].map((point) => walkGridPosition(grid, point));
    assert.deepEqual(layout.zones.filter((zone) => zone.kind === "private" && !places.some((at) => Math.abs(at.x - zone.x) < zone.width / 2 && Math.abs(at.z - zone.z) < zone.depth / 2)).map(({ id }) => id), [], `${teamCount} x ${peoplePerTeam}`);
  }
});

test("a locked desk shuts no colleague out from the next one", () => {
  for (const [teamCount, peoplePerTeam, seed] of [[8, 8, 3], [10, 10, 3], [12, 12, 2]] as const) {
    const { layout } = generateVillage({ teamCount, peoplePerTeam, seed }), world = campusWorldFromConfig({ version: 1, layout }), grid = makeWalkGrid(world), shutOut: string[] = [];
    const within = (at: { x: number; z: number }, zone: { x: number; z: number; width: number; depth: number }, airM: number) => Math.abs(at.x - zone.x) < zone.width / 2 + airM && Math.abs(at.z - zone.z) < zone.depth / 2 + airM;
    for (const { id, area } of teamHouses(layout)) {
      const free = [...walkGridAround(grid, area, Math.ceil(Math.max(area.width, area.depth) / 2 / WALK_GRID_STEP_M) + 8)].filter((point) => !grid.blocked[point]);
      const desks = layout.zones.filter((zone) => zone.kind === "private" && zone.id.startsWith(`${id}-`));
      const outside = free.filter((point) => !within(walkGridPosition(grid, point), area, 1));
      for (const locked of desks) {
        const open = new Set(free.filter((point) => !within(walkGridPosition(grid, point), locked, world.playerRadius))), next = [...outside];
        while (next.length) { const point = next.pop()!; if (open.delete(point)) next.push(point - 1, point + 1, point - grid.columns, point + grid.columns); }
        const cutOff = [...open].map((point) => walkGridPosition(grid, point)), reached = free.filter((point) => !open.has(point)).map((point) => walkGridPosition(grid, point)).filter((at) => !within(at, locked, world.playerRadius));
        for (const desk of desks) if (desk !== locked && cutOff.some((at) => within(at, desk, 0)) && !reached.some((at) => within(at, desk, 0))) shutOut.push(`${desk.id} by ${locked.id}`);
      }
    }
    assert.deepEqual(shutOut, [], `${teamCount} teams of ${peoplePerTeam}, seed ${seed}`);
  }
});

test("nobody in a team house disappears behind something tall", () => {
  for (const peoplePerTeam of [1, 4, 9, 16]) {
    const { layout } = generateVillage({ teamCount: 24, peoplePerTeam }), areas = teamHouses(layout).map(({ area }) => area);
    const props = layout.props.filter(({ x, z }) => areas.some((area) => Math.abs(x - area.x) <= area.width / 2 && Math.abs(z - area.z) <= area.depth / 2));
    assert.deepEqual(hiddenSeats({ props }), [], `${peoplePerTeam} people`);
  }
});

/** Widths of shared buildings, about as many as a company of this size gets. */
const planFor = (teamCount: number, peoplePerTeam: number, shared: number): VillagePlan => planVillage({ teamCount, peoplePerTeam, sharedWidths: Array.from({ length: shared }, (_, i) => 16 + (i * 5) % 9) });
/** Metres from the arrival point to the front of the farthest team house, walking in eight directions. */
const farthestHouse = ({ lots, spawn }: VillagePlan): number => Math.max(...lots.filter(({ kind }) => kind === "team").map(({ area }) => {
  const across = Math.abs(area.x - spawn.x), along = Math.abs(area.z + area.depth / 2 - spawn.z);
  return Math.max(across, along) + Math.min(across, along) * (Math.SQRT2 - 1);
}));

test("a plan is made fast, is always the same and keeps walks short", () => {
  const MOST_MS = 50, MOST_WALK_M = 80;
  const times = Array.from({ length: 5 }, () => { const start = performance.now(); planFor(20, 10, 11); return performance.now() - start; });
  assert.ok(Math.min(...times) < MOST_MS, `planning took ${Math.min(...times).toFixed(1)} ms`);
  assert.deepEqual(planFor(20, 10, 11), planFor(20, 10, 11));
  for (const [teams, people, shared] of [[5, 10, 4], [10, 10, 6], [7, 14, 6]] as const) { const metres = farthestHouse(planFor(teams, people, shared)); assert.ok(metres <= MOST_WALK_M, `${teams} x ${people}: ${metres.toFixed(0)} m`); }
});

test("small companies get a small village", () => {
  const MOST_M = { width: 64, depth: 90 };
  for (const [teams, people] of [[1, 1], [1, 5], [2, 5], [3, 2]] as const) { const { width, depth } = generateVillage({ teamCount: teams, peoplePerTeam: people }).layout.dimensions!; assert.ok(width <= MOST_M.width && depth <= MOST_M.depth, `${teams} x ${people}: ${width} x ${depth} m`); }
});

test("the wood gets thinner before a map holds too many objects", () => {
  const { layout } = generateVillage({ teamCount: 30, peoplePerTeam: 10 });
  assert.ok(layout.props.length <= MAP_LIMITS.props, `${layout.props.length} props`);
});

test("nothing wild grows on the paving around the arrival square", () => {
  const WILD = /^gv-(tree|bush|rocks|mushrooms|fallen-log)/, WAYS_M = 3;
  for (const [teams, people] of [[1, 5], [5, 10], [20, 10]] as const) {
    const { layout } = generateVillage({ teamCount: teams, peoplePerTeam: people }), square = layout.zones.find(({ id }) => id === "square-1")!;
    // The strips beside the square: its own beds are the work of its design.
    const wild = layout.props.filter(({ asset, x, z }) => WILD.test(asset) && Math.abs(z - square.z) < square.depth / 2 - 0.5 && Math.abs(x - square.x) > square.width / 2 + 0.2 && Math.abs(x - square.x) < square.width / 2 + WAYS_M);
    assert.deepEqual(wild.map(({ asset, x, z }) => `${asset} (${x}, ${z})`), []);
  }
});
