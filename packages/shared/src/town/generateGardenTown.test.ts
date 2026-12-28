import assert from "node:assert/strict";
import test from "node:test";
import { generateGardenTown } from "./generateGardenTown.js";
import { readRoomLayout, roomPropDefinition } from "../roomLayout.js";
import { createPropPlacementIndex, propPlacementIssue } from "../propPlacementRules.js";
import { countMeetingRoomSeats } from "../meetingRoomCapacity.js";
import { spawnProblem, newlyBlockedEntrances } from "../mapAccess.js";
import { MAP_LIMITS } from "../mapLimits.js";
import { isTerrainTooDetailed } from "../surfaces/terrainBlockers.js";

test("Town keeps the original Village landscape and adds city surfaces around complete offices", () => {
  const { layout } = generateGardenTown({ totalPeople: 20, teamCount: 2, peoplePerTeam: 10, seed: 7, language: "en" });
  const saved = readRoomLayout(JSON.parse(JSON.stringify({ layout })));
  assert.ok(layout.zones.some(zone => zone.id === "town-square"));
  assert.equal(layout.ground?.look, "slabs");
  assert.equal(layout.zones.filter(zone => zone.kind === "private" && zone.width === 5 && zone.depth === 5).length, 20);
  assert.ok(layout.props.some(prop => prop.asset.startsWith("gv-fountain-")), "the Village fountain composition remains");
  assert.ok(layout.floors?.some(floor => floor.look === "water"), "the original river and gardens remain");
  assert.ok(layout.props.some(prop => /flowers|bush/.test(prop.asset)), "layered Village planting remains");
  assert.ok(layout.floors?.some(floor => floor.id.startsWith("town-street-mark-")), "city streets carry lane markings");
  const capacities = Object.values(countMeetingRoomSeats(layout.zones, layout.props));
  for (const capacity of [10, 20, 24]) assert.ok(capacities.includes(capacity), `meeting capacity ${capacity}`);
  for (const key of ["props", "zones", "walls", "doors", "floors"] as const) assert.equal(saved[key]!.length, layout[key]!.length, key);
  assert.equal(spawnProblem(saved), null);
  assert.deepEqual(newlyBlockedEntrances(saved, null), []);
});

test("Town city details fit the persistence budget at the maximum population", () => {
  const { layout } = generateGardenTown({ totalPeople: 1000, teamCount: 245, peoplePerTeam: 5, seed: 7 });
  const saved = readRoomLayout(JSON.parse(JSON.stringify({ layout })));
  assert.equal(saved.zones.filter(zone => zone.kind === "private").length, 1000);
  assert.ok(saved.zones.some(zone => zone.id === "town-square"));
  for (const key of ["props", "zones", "walls", "doors", "floors", "roadways"] as const) {
    assert.ok((layout[key]?.length ?? 0) <= MAP_LIMITS[key], key);
    assert.equal(saved[key]?.length ?? 0, layout[key]?.length ?? 0, key);
  }
});

test("Town floors meet the server office boundary check when avenues extend beyond the map", () => {
  const cases = [[1, 1, 1], [20, 2, 3], [20, 2, 7], [140, 10, 7], [150, 10, 1], [150, 10, 3], [150, 10, 7], [150, 10, 12], [202, 14, 23]] as const;
  for (const [totalPeople, teamCount, seed] of cases) {
    const { layout } = generateGardenTown({ totalPeople, teamCount, peoplePerTeam: Math.ceil(totalPeople / teamCount), seed });
    const saved = readRoomLayout(JSON.parse(JSON.stringify({ layout })));
    assert.equal(isTerrainTooDetailed(saved), false, `${totalPeople} people, seed ${seed} must meet the server terrain processing limit`);
    const { width, depth } = saved.dimensions!;
    if (totalPeople === 150 && seed === 3) assert.deepEqual(saved.dimensions, { width: 202, depth: 210 });
    if (totalPeople === 150 && seed === 12) {
      for (const prop of saved.props.filter(item => item.id.startsWith("town-arrival-car-"))) {
        const { width, depth, collision } = roomPropDefinition(prop.asset)!;
        Object.assign(prop, { width, depth, collision });
      }
      const index = createPropPlacementIndex(saved);
      for (const prop of saved.props) assert.ok(!propPlacementIssue(prop, saved, index), prop.id);
    }
    for (const floor of saved.floors ?? []) {
      assert.ok(Math.abs(floor.x) - floor.width / 2 < width / 2 && Math.abs(floor.z) - floor.depth / 2 < depth / 2, `${totalPeople} people, seed ${seed}, ${floor.id} must overlap the office boundary`);
    }
  }
});
