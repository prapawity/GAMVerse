import { isTenTeamVillage, tenTeamDeskZones, tenTeamMeetingZone } from "./rooms.js";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { campusWorldFromConfig, isPositionWalkable } from "../../index.js";
import { countMeetingRoomSeats } from "../../meetingRoomCapacity.js";
import { MAP_LIMITS } from "../../mapLimits.js";
import { readRoomLayout, roomPropDefinition, roomPropSeatAnchors, type RoomLayout, type RoomLayoutZone } from "../../roomLayout.js";
import { isTerrainTooDetailed } from "../../surfaces/terrainBlockers.js";
import { makeWalkGrid, walkGridAround, walkGridLineFree, walkGridPosition, type WalkGrid } from "../../walkGrid.js";
import { planCompany } from "../companyPlan.js";
import { generateVillage, type VillageInputs } from "../generateVillage.js";
import { teamHouses } from "../teamHouses.js";
import { mostProps, LEFT_FOR_PEOPLE } from "../villageLimits.js";
import { hiddenSeats, villageProblems } from "../villageRules.js";
import { tenTeamVillageEntries } from "./entries.js";
import { TEN_TEAM_COUNT, TEN_TEAM_PEOPLE, TEN_TEAM_VILLAGE_VARIANT, villageTeamNumber, villageVariantForOffice } from "./definition.js";

const SEEDS = [1, 3, 7, 23, 101] as const;
const INPUT = { teamCount: TEN_TEAM_COUNT, peoplePerTeam: TEN_TEAM_PEOPLE, variant: TEN_TEAM_VILLAGE_VARIANT } as const;
const made = new Map<number, ReturnType<typeof generateVillage>>();
const village = (seed: number) => {
  const result = made.get(seed) ?? generateVillage({ ...INPUT, seed });
  made.set(seed, result);
  return result;
};
const meetings = (layout: RoomLayout) => layout.zones.filter((zone) => /^team-\d+-table$/.test(zone.id));
const inside = (point: { x: number; z: number }, zone: RoomLayoutZone, marginM = 0) =>
  Math.abs(point.x - zone.x) <= zone.width / 2 + marginM && Math.abs(point.z - zone.z) <= zone.depth / 2 + marginM;

/** Flood the production collision grid. Closing all team rooms models a walker with no meeting-room access. */
function publicReach(layout: RoomLayout, closed: readonly RoomLayoutZone[] = []) {
  const world = campusWorldFromConfig({ version: 1, layout }),
    grid = makeWalkGrid(world);
  if (closed.length)
    for (const zone of closed) {
      const reach = Math.ceil((Math.max(zone.width, zone.depth) / 2 + world.playerRadius) / 0.25);
      for (const cell of walkGridAround(grid, zone, reach))
        if (inside(walkGridPosition(grid, cell), zone, world.playerRadius)) grid.blocked[cell] = 1;
    }
  const seen = new Uint8Array(grid.blocked.length),
    queue = new Uint32Array(grid.blocked.length);
  let read = 0,
    write = 0;
  const visit = (cell: number) => {
    if (cell >= 0 && cell < seen.length && !seen[cell] && !grid.blocked[cell]) {
      seen[cell] = 1;
      queue[write++] = cell;
    }
  };
  for (const cell of walkGridAround(grid, layout.spawnPoint!, 1)) visit(cell);
  while (read < write) {
    const cell = queue[read++]!,
      column = cell % grid.columns;
    if (column > 0) visit(cell - 1);
    if (column + 1 < grid.columns) visit(cell + 1);
    visit(cell - grid.columns);
    visit(cell + grid.columns);
  }
  const reaches = (point: { x: number; z: number }) =>
    [...walkGridAround(grid, point, 2)].some(
      (cell) =>
        seen[cell] &&
        Math.hypot(walkGridPosition(grid, cell).x - point.x, walkGridPosition(grid, cell).z - point.z) < 0.36 &&
        walkGridLineFree(grid, walkGridPosition(grid, cell), point),
    );
  return { world, grid, seen, reaches };
}

function openDoorPoints(layout: RoomLayout, team: number) {
  const door = layout.doors.find((door) => door.id === `team-${team}-table-door-s`);
  const wall = layout.walls.find((wall) => wall.id === door?.wallId);
  assert.ok(door && wall);
  assert.equal(door.kind ?? "door", "door");
  assert.equal(wall.axis, "horizontal");
  assert.ok(door.width >= 2);
  return { outside: { x: wall.x + door.offset, z: wall.z + 1.3 }, inside: { x: wall.x + door.offset, z: wall.z - 1.3 } };
}

test("only exactly 140 people in ten teams opts in, and explicit incompatible inputs are refused", () => {
  assert.equal(villageVariantForOffice(140, 10), TEN_TEAM_VILLAGE_VARIANT);
  for (const [people, teams] of [
    [139, 10],
    [141, 10],
    [140, 9],
    [140, 11],
    [NaN, 10],
    [140, Infinity],
  ])
    assert.equal(villageVariantForOffice(people!, teams!), undefined);
  for (const input of [
    { ...INPUT, teamCount: 9 },
    { ...INPUT, peoplePerTeam: 13 },
    { ...INPUT, variant: "unknown" },
  ])
    assert.throws(() => generateVillage(input as VillageInputs), /exactly ten teams of fourteen/);
});

test("existing village output remains byte-for-byte stable without the opt-in", () => {
  for (const [teamCount, peoplePerTeam, expected] of [
    [10, 14, "6f8d88070bf97c1c53ccabf84de27b3a7aeafaa3abeb9886e16ca704a9da5c6f"],
    [3, 2, "faa2c027f5cc47d3e85d9b40689bb1962dc93f18f3bd5e0387eba6afaa2672b8"],
  ] as const)
    assert.equal(
      createHash("sha256")
        .update(JSON.stringify(generateVillage({ teamCount, peoplePerTeam })))
        .digest("hex"),
      expected,
    );
});

for (const seed of SEEDS) {
  test(`ten-team seed ${seed}: all fourteen meeting seats and desks belong to each numbered team`, () => {
    const { layout, issues, leftOut } = village(seed),
      rooms = meetings(layout),
      seats = countMeetingRoomSeats(layout.zones, layout.props);
    assert.deepEqual(issues, []);
    assert.deepEqual(leftOut, []);
    assert.equal(rooms.length, 10);
    assert.equal(layout.zones.filter((zone) => zone.kind === "private").length, 140);
    assert.deepEqual(
      rooms.map((room) => seats[room.id]),
      Array(10).fill(14),
    );
    const houses = teamHouses(layout);
    assert.equal(houses.length, 10);
    for (let team = 1; team <= 10; team += 1) {
      const house = houses.find((house) => house.id === `team-${team}`)!;
      assert.equal(house.desks.length, 14);
      assert.equal(house.tableId, `team-${team}-table`);
      assert.ok(house.name.startsWith(`${villageTeamNumber(team)} `));
      assert.equal(house.parts.length >= 2, true, "office and separate meeting floors stay grouped without covering the public passage");
      const room = rooms.find((room) => room.id === house.tableId)!;
      assert.equal(layout.walls.filter((wall) => wall.id.startsWith(`team-${team}-table-wall-`)).length, 4);
      assert.equal(layout.doors.filter((door) => door.wallId.startsWith(`team-${team}-table-wall-`)).length, 1);
      for (const other of layout.zones.filter((zone) => zone !== room))
        assert.ok(
          Math.abs(room.x - other.x) >= (room.width + other.width) / 2 || Math.abs(room.z - other.z) >= (room.depth + other.depth) / 2,
          `${room.id} must not overlap ${other.id}`,
        );
    }
  });
  test(`ten-team seed ${seed}: collision, save limits, visible seats and decoration remain valid`, () => {
    const { layout } = village(seed);
    assert.deepEqual(villageProblems(layout), []);
    assert.deepEqual(hiddenSeats(layout), []);
    for (const kind of Object.keys(MAP_LIMITS) as (keyof typeof MAP_LIMITS)[])
      assert.ok((layout[kind]?.length ?? 0) <= MAP_LIMITS[kind], kind);
    assert.ok(layout.props.length <= mostProps(false));
    assert.ok(layout.floors!.length <= MAP_LIMITS.floors - LEFT_FOR_PEOPLE.floors);
    assert.equal(isTerrainTooDetailed(layout), false);
    const raw = JSON.parse(JSON.stringify({ version: 1, layout })),
      saved = readRoomLayout(raw);
    for (const kind of ["props", "zones", "walls"] as const) assert.deepEqual(saved[kind], raw.layout[kind], `${kind} survives saving`);
    assert.deepEqual(
      saved.floors!.map((floor) => ({ ...floor, from: floor.from ?? 0 })),
      raw.layout.floors.map((floor: NonNullable<RoomLayout["floors"]>[number]) => ({ ...floor, from: floor.from ?? 0 })),
      "floor geometry and default ground base survive saving",
    );
    assert.deepEqual(
      saved.doors,
      raw.layout.doors.map((door: RoomLayout["doors"][number]) => ({ ...door, kind: door.kind ?? "door", leaves: door.leaves ?? 1 })),
      "door geometry and opening/leaf semantics survive parser defaults",
    );
  });
  test(`ten-team seed ${seed}: both public door approaches and all 140 meeting chair approaches are reachable`, () => {
    const { layout } = village(seed),
      { world, grid, reaches } = publicReach(layout);
    for (let team = 1; team <= 10; team += 1) {
      const door = openDoorPoints(layout, team);
      assert.ok(reaches(door.outside), `team ${team} public landing`);
      assert.ok(reaches(door.inside), `team ${team} entrance inside`);
      assert.ok(walkGridLineFree(grid, door.outside, door.inside), `team ${team} open doorway`);
      const zone = meetings(layout).find((room) => room.id === `team-${team}-table`)!;
      const chairs = layout.props.filter((prop) => inside(prop, zone) && roomPropDefinition(prop.asset)?.interaction === "sit");
      assert.equal(chairs.length, 14);
      for (const chair of chairs) {
        const anchors = roomPropSeatAnchors(chair);
        assert.equal(anchors.length, 1);
        const seat = anchors[0]!,
          direction = seat.x < zone.x ? -1 : 1;
        const approach = { x: seat.x + direction * 1.2, z: seat.z };
        const beside = { x: seat.x + direction, z: seat.z };
        assert.ok(inside(approach, zone), `${chair.id} has space inside its room`);
        assert.ok(isPositionWalkable(approach, world), `${chair.id} approach is walkable`);
        assert.ok(reaches(approach), `${chair.id} is reached from the public square`);
        assert.ok(walkGridLineFree(grid, approach, beside), `${chair.id} has a clear place to sit and stand again`);
      }
    }
  });
  test(`ten-team seed ${seed}: locking all ten meeting rooms keeps the public landings and all 140 desks reachable`, () => {
    const { layout } = village(seed),
      { grid, seen, reaches } = publicReach(layout, meetings(layout));
    for (let team = 1; team <= 10; team += 1) {
      const door = openDoorPoints(layout, team);
      assert.ok(reaches(door.outside), `team ${team} public landing stays outside every meeting lock`);
      assert.equal(reaches(door.inside), false, `team ${team} closed room is not part of a public route`);
    }
    for (const zone of layout.zones.filter((zone) => zone.kind === "private"))
      assert.ok(
        [...walkGridAround(grid, zone, Math.ceil(Math.max(zone.width, zone.depth) / 0.5))].some(
          (cell) => seen[cell] && inside(walkGridPosition(grid, cell), zone),
        ),
        `${zone.id} remains reachable`,
      );
  });
}

test("five pairs stay on opposite sides of the public avenue across seeds", () => {
  for (const seed of SEEDS) {
    const { plan } = planCompany({ ...INPUT, seed }),
      teams = plan.lots.filter((lot) => lot.kind === "team");
    const rows = [...new Set(teams.map((lot) => lot.row))];
    assert.equal(rows.length, 5);
    for (const row of rows) {
      const pair = teams.filter((lot) => lot.row === row);
      assert.equal(pair.length, 2);
      assert.ok(pair.some((lot) => lot.area.x + lot.area.width / 2 < plan.spawn.x));
      assert.ok(pair.some((lot) => lot.area.x - lot.area.width / 2 > plan.spawn.x));
    }
    assert.ok(plan.lots.some((lot) => lot.kind === "square"));
    assert.ok(plan.lots.some((lot) => lot.kind === "shared"));
    assert.ok(plan.lots.some((lot) => lot.kind === "garden" || lot.kind === "park"));
    assert.ok(plan.river.bridges.length);
  }
});

test("public team destinations are inside the office house without crossing any locked meeting", () => {
  for (const seed of SEEDS) {
    const { layout } = village(seed),
      entries = tenTeamVillageEntries(layout);
    assert.equal(entries.length, 10);
    const publicLand = publicReach(layout, meetings(layout)),
      openLand = publicReach(layout);
    for (const entry of entries) {
      assert.ok(isPositionWalkable(entry.deskEntry, publicLand.world));
      assert.ok(publicLand.reaches(entry.deskEntry), entry.teamId);
      assert.equal(
        meetings(layout).some((room) => inside(entry.deskEntry, room)),
        false,
      );
      const house = teamHouses(layout).find((house) => house.id === entry.teamId)!;
      assert.ok(
        house.parts.some((part) => inside(entry.deskEntry, { ...part, id: "", name: "", kind: "meeting", color: "" })),
        "office destination is indoors",
      );
      assert.ok(entry.meetingEntry);
      assert.ok(openLand.reaches(entry.meetingEntry));
      assert.ok(
        inside(
          entry.meetingEntry,
          meetings(layout).find((room) => room.id === entry.meetingId)!,
        ),
      );
    }
    assert.deepEqual(tenTeamVillageEntries({ ...layout, doors: undefined }), []);
    assert.deepEqual(tenTeamVillageEntries({ ...layout, floors: [] }), []);
  }
  assert.deepEqual(tenTeamVillageEntries(generateVillage({ teamCount: 10, peoplePerTeam: 14 }).layout), []);
});

test("meeting geometry uses its zone prefix so editor removal can remove the room without orphan walls", () => {
  const { layout } = village(7);
  for (const room of meetings(layout)) {
    assert.equal(layout.walls.filter((wall) => wall.id.startsWith(`${room.id}-`)).length, 4);
    assert.equal(layout.doors.filter((door) => door.id.startsWith(`${room.id}-`)).length, 1);
  }
});

test("every desk destination and custom team label survives even when every dedicated meeting is removed", () => {
  const { layout } = village(7),
    removedIds = new Set(meetings(layout).map((room) => room.id));
  const removed = {
    ...layout,
    zones: layout.zones.filter((zone) => !removedIds.has(zone.id)),
    walls: layout.walls.filter((wall) => ![...removedIds].some((id) => wall.id.startsWith(`${id}-`))),
    doors: layout.doors.filter((door) => ![...removedIds].some((id) => door.id.startsWith(`${id}-`))),
    floors: layout.floors!.filter((floor) => ![...removedIds].some((id) => floor.id.startsWith(`${id}-`))),
  };
  const entries = tenTeamVillageEntries(removed);
  assert.equal(teamHouses(removed).length, 10, "paired office houses still exist after meeting removal");
  assert.equal(entries.length, 10);
  for (const entry of entries) {
    assert.equal(entry.meetingEntry, undefined);
    assert.ok(entry.teamName.startsWith(entry.teamId.replace("team-", "").padStart(2, "0")));
  }
});

test("the paired public-room profile keeps lounge and garden seats usable on previously failing terrain seeds", () => {
  for (const seed of [1697034193, 4020695695, 1662112984, 831056492, 2127474008]) {
    const { layout, issues, leftOut } = generateVillage({ ...INPUT, seed });
    assert.deepEqual(issues, [], `seed ${seed}`);
    assert.deepEqual(leftOut, [], `seed ${seed}`);
    assert.deepEqual(villageProblems(layout), [], `seed ${seed}`);
    assert.deepEqual(hiddenSeats(layout), [], `seed ${seed}`);
    assert.deepEqual(
      meetings(layout).map((room) => countMeetingRoomSeats(layout.zones, layout.props)[room.id]),
      Array(10).fill(14),
    );
    assert.equal(tenTeamVillageEntries(layout).length, 10);
  }
});

test("the paired cafe sofa faces south toward its coffee table", () => {
  for (const seed of [7, 1697034193, 831056492]) {
    const { layout } = village(seed),
      cafe = layout.zones.find((zone) => zone.id === "cafe-1")!;
    const sofa = layout.props.find((prop) => prop.asset === "gv-sofa-two-mustard" && inside(prop, cafe))!;
    const table = layout.props.find((prop) => prop.asset === "gv-coffee-table-round-honey" && inside(prop, cafe))!;
    assert.ok(sofa && table);
    for (const seat of roomPropSeatAnchors(sofa)) {
      assert.ok(table.z > seat.z);
      assert.ok(Math.cos(seat.facingRad) > 0.99, "a person faces the table to the south rather than the wall to the north");
    }
  }
});

test("the paired cafe has its cup sign and inside mat while its doorway stays reachable", () => {
  for (const seed of [7, 1697034193, 831056492]) {
    const { layout } = village(seed),
      cafe = layout.zones.find((zone) => zone.id === "cafe-1")!;
    const door = layout.doors.find((door) => door.id === "cafe-1-door-s")!;
    const wall = layout.walls.find((wall) => wall.id === door.wallId)!;
    const mat = layout.props.find((prop) => prop.asset === "gv-doormat-plain-teal" && inside(prop, cafe));
    const sign = layout.props.find(
      (prop) =>
        prop.asset === "gv-door-sign-cup-teal" && Math.abs(prop.x - cafe.x) < cafe.width / 2 && prop.z > wall.z && prop.z < wall.z + 2,
    );
    assert.ok(mat, "the doormat identifies the cafe entrance from inside");
    assert.ok(sign, "the cup sign identifies the cafe from the public lane");
    const doorX = wall.x + door.offset;
    assert.equal(mat.x, doorX);
    assert.ok(mat.z < wall.z && mat.z > wall.z - 1);
    assert.ok(Math.abs(sign.x - doorX) > door.width / 2, "the sign stands beside the entrance rather than in it");
    const { reaches, grid } = publicReach(layout),
      outside = { x: doorX, z: wall.z + 1.3 },
      indoors = { x: doorX, z: wall.z - 1.3 };
    assert.ok(reaches(outside) && reaches(indoors));
    assert.ok(walkGridLineFree(grid, outside, indoors));
  }
});

test("moving an office preserves arbitrary desk and meeting IDs without losing the team's doors", () => {
  const { layout } = village(7);
  const moved = {
    ...layout,
    zones: layout.zones.map((zone) => {
      if (zone.id === "team-1-office-1") return { ...zone, id: "desk-from-old-floor" };
      if (zone.id === "team-1-table") return { ...zone, id: "reserved-room", name: "Reserved boardroom" };
      return zone;
    }),
  };
  assert.ok(isTenTeamVillage(moved));
  assert.equal(isTenTeamVillage(generateVillage({ ...INPUT, variant: undefined }).layout), false);
  const desks = tenTeamDeskZones(moved, "team-1");
  assert.equal(desks.length, TEN_TEAM_PEOPLE);
  assert.ok(desks.some((zone) => zone.id === "desk-from-old-floor"));
  assert.equal(tenTeamMeetingZone(moved, "team-1")?.id, "reserved-room");
  const entry = tenTeamVillageEntries(moved).find((team) => team.teamId === "team-1")!;
  assert.equal(entry.meetingId, "reserved-room");
  assert.equal(entry.teamName, layout.zones.find((zone) => zone.id === "team-1-table")!.name);
  assert.equal(teamHouses(moved).find((team) => team.id === "team-1")?.name, entry.teamName);
  assert.ok(entry.meetingEntry);
  assert.notDeepEqual(entry.deskEntry, entry.meetingEntry);
  assert.equal(teamHouses(moved).find((team) => team.id === "team-1")?.tableId, "reserved-room");
});
