import assert from "node:assert/strict";
import test from "node:test";
import { generateCampusMap } from "./campusMapGenerator.js";
import { compactCivicLots, planCompactCampus } from "./campusCompactPlan.js";
import { roomZoneEntranceIssues } from "./index.js";
import { LEGACY_TRANSPORTERS } from "./transporters.js";

const overlaps = (a: { x: number; z: number; width: number; depth: number }, b: { x: number; z: number; width: number; depth: number }) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 - 0.01 && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 - 0.01;

test("the compact plan keeps the map proportionate for 5 to 10 teams", () => {
  for (const teamCount of [5, 6, 7, 8, 9, 10]) for (const peoplePerTeam of [4, 10, 15]) {
    const plan = planCompactCampus(teamCount, peoplePerTeam);
    assert.ok(plan, `${teamCount} teams of ${peoplePerTeam} get a compact plan`);
    const ratio = plan.width / plan.depth;
    assert.ok(ratio >= 0.8 && ratio <= 2, `${teamCount}×${peoplePerTeam}: ratio ${ratio.toFixed(2)}`);
  }
  assert.equal(planCompactCampus(4, 15), null, "four teams keep the original layout");
  assert.equal(planCompactCampus(10, 16), null, "sixteen-person teams keep the original layout");
});

test("every compact campus is clear of overlaps, has a clear entrance on every room and a park and field lot", () => {
  for (const teamCount of [5, 6, 7, 8, 9, 10]) for (const peoplePerTeam of [4, 15]) {
    const { layout } = generateCampusMap({ totalPeople: teamCount * peoplePerTeam, peoplePerTeam, teamCount });
    const plan = planCompactCampus(teamCount, peoplePerTeam)!;
    assert.deepEqual(layout.dimensions, { width: plan.width, depth: plan.depth });
    for (const a of layout.zones) {
      assert.ok(Math.abs(a.x) + a.width / 2 <= plan.width / 2 && Math.abs(a.z) + a.depth / 2 <= plan.depth / 2, `${a.id} is inside the map`);
      for (const b of layout.zones) if (a.id < b.id) assert.ok(!overlaps(a, b), `${a.id} / ${b.id}`);
      for (const road of layout.roadways ?? []) assert.ok(!overlaps(a, road), `${a.id} / ${road.id}`);
    }
    assert.deepEqual(roomZoneEntranceIssues(layout), [], `${teamCount}×${peoplePerTeam} entrances`);
    const lots = compactCivicLots(layout);
    assert.ok(lots && lots.park.width >= 30 && lots.field.width >= 40, `${teamCount}×${peoplePerTeam} lots`);
    assert.equal(layout.props.filter((prop) => prop.id.startsWith("campus-vehicle-")).length >= 5 && layout.props.filter(prop => prop.asset.startsWith("mount-")).length <= 16, true);
  }
});

test("parked transporters are spread over the streets: different types, never bunched together", () => {
  const { layout } = generateCampusMap({ totalPeople: 60, peoplePerTeam: 6, teamCount: 10, seed: 3 });
  const vehicles = layout.props.filter((prop) => prop.id.startsWith("campus-vehicle-"));
  assert.equal(vehicles.length, Math.ceil(11 * 1.3), "eleven safe original pickups grow by thirty percent, rounded up");
  assert.ok(vehicles.some(prop => prop.asset === "mount-horse"));
  assert.ok(vehicles.some(prop => prop.asset === "mount-raptor"));
  assert.equal(new Set(vehicles.map((v) => v.asset)).size, vehicles.length, "each parked transporter is a different type");
  for (const a of vehicles) for (const b of vehicles) if (a.id < b.id) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 5, `${a.id} / ${b.id}`);
  const xs = vehicles.map((v) => v.x), zs = vehicles.map((v) => v.z);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 150 && Math.max(...zs) - Math.min(...zs) > 30, "they cover the map, not one corner");
});

test("compact civic row contains a planted garden and clear former aircraft stands", async () => {
  const { campusCivicDesign, AIRFIELD_PAD_RADIUS_M } = await import("./campusCivicDesign.js");
  for (const teamCount of [5, 8, 10]) {
    const { layout } = generateCampusMap({ totalPeople: teamCount * 10, peoplePerTeam: 10, teamCount, seed: 3 });
    const design = campusCivicDesign(layout)!;
    const trees = layout.props.filter(prop => prop.id.startsWith("campus-civic-park-west-public-park") && prop.asset.startsWith("vx-tree-"));
    assert.ok(trees.length >= 10, `${teamCount}: ${trees.length} trees`);
    const aircraft = layout.props.filter(prop => prop.id.startsWith("campus-airfield-aircraft-"));
    assert.equal(aircraft.length, 0);
    assert.ok(layout.props.every(prop => !LEGACY_TRANSPORTERS.some(legacy => legacy.id === prop.asset)));
    assert.equal(design.garden.width, design.parking.width);
    const parking = layout.props.filter(prop => prop.id.startsWith("campus-car-park-"));
    assert.equal(parking.length, 0);
    assert.equal(design.track.x - design.track.width / 2 + 1.4, layout.zones.find(zone => zone.id === "shared-lobby")!.x - layout.zones.find(zone => zone.id === "shared-lobby")!.width / 2);
    assert.equal(design.airfield.width, design.football.width);
    assert.equal(design.airfield.x + design.airfield.width / 2, design.football.x - design.football.width / 2);
    for (const [index, pad] of design.pads.entries()) {
      for (const other of design.pads.slice(index + 1)) assert.ok(Math.hypot(pad.x - other.x, pad.z - other.z) >= 2 * AIRFIELD_PAD_RADIUS_M);
      assert.ok(Math.abs(pad.z) + AIRFIELD_PAD_RADIUS_M < design.airfield.depth / 2);

      assert.ok(Math.abs(pad.x - design.airfield.x) + AIRFIELD_PAD_RADIUS_M < design.airfield.width / 2);
    }
    assert.deepEqual(roomZoneEntranceIssues(layout), []);
  }
});

test("roadside vehicles keep approximately 60 percent of evenly spaced candidate spots", async () => {
  const { keepRoadVehicleSpot } = await import("./campusRoadVehicleSelection.js");
  for (const count of [8, 20, 26, 40]) {
    const kept = Array.from({ length: count }, (_, index) => keepRoadVehicleSpot(index));
    assert.equal(kept.filter(Boolean).length, Math.ceil(count * 0.6));
    assert.ok(!kept.slice(0, -2).some((value, i) => !value && !kept[i + 1] && !kept[i + 2]));
  }
});

test("compact campus uses separated lights, varied flowers and civic hangouts", async () => {
  const { layout } = generateCampusMap({ totalPeople: 50, peoplePerTeam: 10, teamCount: 5, seed: 3 });
  const lights = layout.props.filter(prop => /^vx-street-(?:lamp|light-(?!traffic))/.test(prop.asset) && /campus-(street-light|utility-pole)-/.test(prop.id));
  for (const [index, first] of lights.entries()) for (const other of lights.slice(index + 1))
    assert.ok(Math.hypot(first.x - other.x, first.z - other.z) >= 10);
  assert.ok(layout.props.some(prop => prop.id.startsWith("campus-civic-hangout-") && prop.asset.startsWith("vx-food-cart-")));
  assert.ok(layout.props.some(prop => prop.id.startsWith("campus-civic-hangout-") && /picnic|bench/.test(prop.asset)));
  assert.equal(layout.props.filter(prop => prop.id.includes("flowerbed-") && prop.asset.startsWith("vx-fountain-")).length, 0);
});
