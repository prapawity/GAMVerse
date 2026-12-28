import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { MAP_LIMITS } from "../../mapLimits.js";
import { countMeetingRoomSeats } from "../../meetingRoomCapacity.js";
import { readRoomLayout, roomPropSeatAnchors, type RoomLayout } from "../../roomLayout.js";
import { isTerrainTooDetailed } from "../../surfaces/terrainBlockers.js";
import { generateVillage } from "../generateVillage.js";
import { teamHouses } from "../teamHouses.js";
import { mostProps } from "../villageLimits.js";
import { villageProblems } from "../villageRules.js";
import { TEAM_ROOMS_VARIANT, TEN_TEAM_VILLAGE_VARIANT } from "./definition.js";
import { tenTeamVillageEntries } from "./entries.js";
import { isTenTeamVillage, pairedVillageTeamIds, tenTeamDeskZones, tenTeamMeetingZone } from "./rooms.js";

// Captured before changing the generator. The first two used the explicit ten-team preset.
test("the ten-team preset and smaller teams keep their exact seeded layouts", () => {
  for (const [teamCount, peoplePerTeam, seed, expected] of [
    [10, 14, 7, "f9fb66848d838c5688fd12e71bfc769345cf59ea7cc06ac05012548793026d89"],
    [10, 14, 1, "0d9a0f56c478fbad80f7c5f00366fbf6b6de545102b70852564b0708c19afdf5"],
    [1, 6, 1, "76c680d09ab10d8285ee023f53d8c8bf29ec2964dfd2cbc2d65fecaa81249027"],
    [5, 12, 7, "d52deecc9dc6bce2a35dff33e5a9dba432a0c06dfccd53e859033f57fc037c0d"],
    [10, 13, 1, "df1b62f1bc30fe1b882f538c8f9ec3e8977d521e1807da5ef51cf410782e4627"],
    [2, 4, 7, "c62c83c06ef014d6e8432c307b45fc8f03576ac06e74c010e45a98ee583a84e6"],
  ] as const) {
    const input = { teamCount, peoplePerTeam, seed, teamNames: ["Engineering", "ทีมขาย"] };
    const { layout } = generateVillage(input);
    assert.equal(createHash("sha256").update(JSON.stringify(layout)).digest("hex"), expected);
    if (peoplePerTeam === 14) {
      assert.ok(isTenTeamVillage(layout));
      assert.deepEqual(generateVillage({ ...input, variant: TEN_TEAM_VILLAGE_VARIANT }).layout, layout);
    } else assert.deepEqual(pairedVillageTeamIds(layout), []);
  }
  assert.equal(createHash("sha256").update(JSON.stringify(generateVillage({ teamCount: 3, peoplePerTeam: 2 }))).digest("hex"),
    "faa2c027f5cc47d3e85d9b40689bb1962dc93f18f3bd5e0387eba6afaa2672b8");
});

test("explicit team rooms accept fourteen through thirty desks, including ten teams of fourteen", () => {
  for (let peoplePerTeam = 14; peoplePerTeam <= 30; peoplePerTeam++) {
    const teamCount = peoplePerTeam === 14 ? 10 : 1;
    const { layout } = generateVillage({ teamCount, peoplePerTeam, variant: TEAM_ROOMS_VARIANT });
    assert.equal(isTenTeamVillage(layout), false);
    assert.equal(pairedVillageTeamIds(layout).length, teamCount);
  }
  for (const peoplePerTeam of [13, 31]) {
    assert.throws(() => generateVillage({ teamCount: 10, peoplePerTeam, variant: TEAM_ROOMS_VARIANT }), RangeError);
  }
});

// Exercise both table-length transitions, odd sizes, the old aisle failure, and decoration thinning.
const SIZES = [[1, 14], [10, 15], [2, 16], [5, 17], [9, 20], [1, 24], [5, 24], [11, 24], [10, 29], [20, 30]] as const;
for (const [teamCount, peoplePerTeam] of SIZES) for (const seed of [1, 7]) {
  test(`${teamCount} teams of ${peoplePerTeam}, seed ${seed}: the saved village has a usable room per team`, () => {
    const { layout, issues, leftOut } = generateVillage({ teamCount, peoplePerTeam, seed });
    assert.deepEqual(issues, []);
    assert.deepEqual(leftOut, []);
    assert.equal(isTerrainTooDetailed(layout), false, "within both ground budgets");
    const raw: { version: number; layout: RoomLayout } = JSON.parse(JSON.stringify({ version: 1, layout }));
    const saved = readRoomLayout(raw);
    assert.deepEqual(saved.dimensions, layout.dimensions);
    assert.deepEqual(saved.spawnPoint, layout.spawnPoint);
    for (const field of Object.keys(MAP_LIMITS) as (keyof typeof MAP_LIMITS)[]) {
      assert.ok((layout[field]?.length ?? 0) <= MAP_LIMITS[field], field);
      assert.deepEqual(saved[field]?.map(item => item.id), layout[field]?.map(item => item.id), field);
    }
    assert.deepEqual(saved.zones, raw.layout.zones);
    assert.deepEqual(saved.props, raw.layout.props);
    assert.deepEqual(saved.walls, raw.layout.walls);
    assert.deepEqual(saved.doors, raw.layout.doors.map(door => ({ ...door, kind: door.kind ?? "door", leaves: door.leaves ?? 1 })));
    assert.deepEqual(saved.floors!.map(floor => ({ ...floor, from: floor.from ?? 0 })),
      raw.layout.floors!.map(floor => ({ ...floor, from: floor.from ?? 0 })));
    assert.deepEqual(villageProblems(saved), []);
    assert.equal(isTenTeamVillage(saved), false, "the ten-team archive flag belongs only to the preset");
    if (teamCount === 20 && peoplePerTeam === 30) assert.equal(saved.props.length, mostProps(true));

    const houses = teamHouses(saved), entries = tenTeamVillageEntries(saved);
    const seats = countMeetingRoomSeats(saved.zones, saved.props);
    assert.equal(houses.length, teamCount);
    assert.equal(entries.length, teamCount);
    assert.equal(saved.zones.filter(zone => zone.kind === "private").length, teamCount * peoplePerTeam);
    for (const [index, house] of houses.entries()) {
      const teamId = `team-${index + 1}`, entry = entries[index]!;
      assert.equal(house.id, teamId);
      assert.equal(house.desks.length, peoplePerTeam);
      assert.ok(house.desks.every(desk => desk.seat && desk.desk), teamId);
      assert.equal(tenTeamDeskZones(saved, teamId).length, peoplePerTeam);
      const room = tenTeamMeetingZone(saved, teamId)!;
      assert.equal(room.id, `${teamId}-table`);
      assert.equal(entry.teamId, teamId);
      assert.equal(entry.meetingId, room.id);
      assert.ok(entry.meetingEntry);
      assert.notDeepEqual(entry.meetingEntry, entry.deskEntry);
      assert.equal(saved.walls.filter(wall => wall.id.startsWith(`${room.id}-wall-`)).length, 4);
      assert.equal(saved.doors.filter(door => door.id.startsWith(`${room.id}-door-`)).length, 1);
      assert.equal(seats[room.id], peoplePerTeam);
      const inside = (point: { x: number; z: number }) =>
        Math.abs(room.x - point.x) < room.width / 2 && Math.abs(room.z - point.z) < room.depth / 2;
      assert.ok(inside(entry.meetingEntry) && !inside(entry.deskEntry));
      const chairs = saved.props.filter(prop => inside(prop) && prop.asset.startsWith("gv-chair-office-"));
      assert.equal(chairs.length, peoplePerTeam);
      assert.ok(chairs.every(chair => roomPropSeatAnchors(chair).every(inside)));
    }
  });
}
