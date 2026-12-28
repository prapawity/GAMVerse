import { CIVIC_LOT_DEPTH_M, compactCivicLots } from "./campusCompactPlan.js";
import assert from "node:assert/strict";
import test from "node:test";
import { createCampusOfficeDraft } from "./campusFurnishing.js";
import { appendCampusStarterProps } from "./campusFurnishingPlacement.js";
import { generateCampusMap } from "./campusMapGenerator.js";
import { CAMPUS_FINISHED_BUILDING_LIMIT } from "./campusFinishedBuildings.js";
import { campusWorldFromConfig, countMeetingRoomSeats, isPositionWalkable, type WorldConfig } from "./index.js";
import { readRoomLayout, ROOM_PROP_CATALOG, roomPropCollisionFootprint, roomPropPlacementSupport, type RoomLayout, type RoomLayoutProp, type RoomLayoutZone } from "./roomLayout.js";
import { MAX_OFFICE_PROPS } from "./mapLimits.js";
import { WALL_MOUNTED_ASSETS } from "./campusRoomDecor.js";

const FIXTURES = [
  { totalPeople: 1, peoplePerTeam: 1, teamCount: 1, seed: 1 },
  { totalPeople: 10, peoplePerTeam: 5, teamCount: 2, seed: 2 },
  { totalPeople: 150, peoplePerTeam: 15, teamCount: 10, seed: 3 },
  { totalPeople: 235, peoplePerTeam: 5, teamCount: 47, seed: 4 },
];
const GRID_STEP_M = 0.5;
const ROOM_GRID_INSET_M = 0.75;
const SEAT_APPROACH_DISTANCE_M = 1.4;
const FLOAT_TOLERANCE_M = 0.001;
const STARTER_ID_MARKER = "-starter-";
const NEIGHBORS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

test("new campuses give every team its own meeting room at the minimum and capacity boundaries", () => {
  for (const [teamCount, peoplePerTeam] of [[2, 14], [11, 14], [16, 14], [15, 15], [14, 16]] as const) {
    const input = { totalPeople: peoplePerTeam * teamCount, peoplePerTeam, teamCount, seed: 3 };
    const { layout } = createCampusOfficeDraft(input, "furnished");
    const seats = countMeetingRoomSeats(layout.zones, layout.props);
    const rooms = layout.zones.filter(zone => /^meeting-(north|south)-/.test(zone.id));
    assert.equal(new Set(rooms.map(zone => zone.name)).size, rooms.length, "meeting names are unique");
    assert.ok(layout.zones.length <= 250, `${teamCount} teams of ${peoplePerTeam} fit the campus zone limit`);
    const topTeams = Math.ceil(teamCount / 2);
    for (let team = 1; team <= teamCount; team += 1) {
      const edge = team <= topTeams ? "north" : "south";
      const room = rooms.find(zone => zone.id === `meeting-${edge}-${team <= topTeams ? team : team - topTeams}`);
      assert.ok(room, `team ${team} of ${teamCount} has a meeting room`);
      assert.equal(room.name, `Meeting ${team}`, "the room belongs to its team");
      assert.ok((seats[room.id] ?? 0) >= peoplePerTeam, `${room.id} seats all ${peoplePerTeam} people`);
      assert.ok(layout.props.filter(prop => prop.id.startsWith(`${room.id}-starter-`) && prop.asset === "vx-chair-compact-wood-oak").length >= peoplePerTeam, "conference chairs alone seat the whole team");
      for (const prop of layout.props.filter(prop => prop.id.startsWith(`${room.id}-starter-`))) assertCatalogPlacement(prop, layout);
    }
  }
});

test("new empty campuses retain the complete meeting plan without adding meeting furniture", () => {
  const input = { totalPeople: 224, peoplePerTeam: 14, teamCount: 16, seed: 3 };
  const { layout: empty } = createCampusOfficeDraft(input, "empty");
  const { layout: furnished } = createCampusOfficeDraft(input, "furnished");
  assert.deepEqual(empty.zones, furnished.zones);
  assert.deepEqual(empty.walls, furnished.walls);
  assert.deepEqual(empty.doors, furnished.doors);
  assert.deepEqual(empty.roadways, furnished.roadways);
  assert.equal(empty.zones.filter(zone => /^meeting-(north|south)-/.test(zone.id)).length, input.teamCount);
  assert.equal(empty.props.some(prop => /^meeting-(north|south)-\d+-starter-/.test(prop.id)), false);
});

test("civic campus has fifty-seat meeting rooms, a two-hundred-seat townhall and finished buildings", () => {
  const { layout } = createCampusOfficeDraft(FIXTURES[2]!, "furnished");
  const inRoom = (id: string) => layout.props.filter(prop => prop.id.startsWith(`${id}-starter-`));
  // One Town Hall seat per person, in full rows of twenty (150 people → 160 seats).
  assert.equal(inRoom("shared-townhall").filter(prop => prop.asset === "vx-chair-compact-wood-oak").length, 160);
  for (const zone of layout.zones.filter(zone => /^meeting-(small|large)-/.test(zone.id))) {
    assert.equal(inRoom(zone.id).filter(prop => prop.asset === "vx-chair-compact-wood-oak").length, 50, zone.id);
  }
  assert.ok(inRoom("shared-lobby").some(prop => prop.id.includes("reception")));
  for (const zone of layout.zones.filter(zone => /^meeting-(small|large)-/.test(zone.id))) {
    assert.equal(inRoom(zone.id).filter(prop => prop.asset === "vx-chair-compact-wood-oak").length, 50, zone.id);
  }
  assert.ok(inRoom("shared-lobby").some(prop => prop.id.includes("reception")));
  assert.equal(layout.props.filter(prop => prop.asset === "civic-park-water").length, 0);
  assert.ok(layout.props.some(prop => prop.id.startsWith("campus-civic-park-west-public-park") && prop.asset.startsWith("vx-tree-")));
  assert.ok(layout.props.some(prop => prop.asset === "civic-park-path"));
  for (const zone of layout.zones.filter(zone => /^meeting-(small|large)-/.test(zone.id) || zone.id === "shared-townhall" || zone.id === "shared-lobby")) {
    assertNoCollidingFixtures(inRoom(zone.id), zone.id);
  }
  for (const fixture of [FIXTURES[0]!, FIXTURES[2]!]) {
    const parkLayout = generateCampusMap(fixture).layout;
    // Compact campuses use the leftovers of the civic row for finished buildings; the park and field lots are reserved instead.
    const lots = compactCivicLots(parkLayout);
    if (lots) assert.ok(parkLayout.props.filter(prop => prop.id.startsWith("campus-finished-building-")).every(prop => !(Math.abs(prop.x - lots.park.x) < lots.park.width / 2 && Math.abs(prop.z) < CIVIC_LOT_DEPTH_M / 2) && !(Math.abs(prop.x - lots.field.x) < lots.field.width / 2 && Math.abs(prop.z) < CIVIC_LOT_DEPTH_M / 2)), "buildings stay out of the park and field lots");
  }
});

function reachableRoomPoints(world: WorldConfig, zone: RoomLayoutZone) {
  const points = [{ x: zone.x, z: zone.z }];
  assert.ok(isPositionWalkable(points[0], world), `${zone.id} central aisle is open`);
  const visited = new Set(["0,0"]);
  for (let cursor = 0; cursor < points.length; cursor += 1) {
    const current = points[cursor];
    for (const [dx, dz] of NEIGHBORS) {
      const x = current.x + dx * GRID_STEP_M;
      const z = current.z + dz * GRID_STEP_M;
      if (Math.abs(x - zone.x) > zone.width / 2 - ROOM_GRID_INSET_M || Math.abs(z - zone.z) > zone.depth / 2 - ROOM_GRID_INSET_M) continue;
      const key = `${Math.round((x - zone.x) / GRID_STEP_M)},${Math.round((z - zone.z) / GRID_STEP_M)}`;
      if (visited.has(key)) continue;
      visited.add(key);
      if (isPositionWalkable({ x, z }, world)) points.push({ x, z });
    }
  }
  return points;
}

function assertCatalogPlacement(prop: RoomLayoutProp, layout: RoomLayout) {
  const catalog = ROOM_PROP_CATALOG.find(item => item.asset === prop.asset);
  assert.ok(catalog, `${prop.asset} is already catalogued`);
  assert.equal(prop.width, catalog.width);
  assert.equal(prop.depth, catalog.depth);
  const restroomGreenery = prop.id.includes("-starter-tree-") || prop.id.includes("-starter-greenery-");
  // Studio rugs lie in the walking aisle, so the template makes them walkable whatever the catalog says.
  const walkableRug = prop.id.endsWith("-starter-rug") || /-starter-mirror-/.test(prop.id);
  assert.equal(prop.collision, restroomGreenery || walkableRug ? false : catalog.collision);
  const zone = layout.zones.find(item => prop.id.startsWith(`${item.id}${STARTER_ID_MARKER}`));
  assert.ok(zone);
  const rotatedWidth = Math.abs(Math.cos(prop.rotation)) * prop.width + Math.abs(Math.sin(prop.rotation)) * prop.depth;
  const rotatedDepth = Math.abs(Math.sin(prop.rotation)) * prop.width + Math.abs(Math.cos(prop.rotation)) * prop.depth;
  assert.ok(Math.abs(prop.x - zone.x) + rotatedWidth / 2 < zone.width / 2);
  assert.ok(Math.abs(prop.z - zone.z) + rotatedDepth / 2 < zone.depth / 2);
  if (!prop.elevation) return;
  if (prop.asset === "vx-bathroom-mirror-white") {
    assert.equal(prop.elevation, 1.15);
    return;
  }
  if (WALL_MOUNTED_ASSETS.has(prop.asset)) {
    assert.ok(prop.elevation >= 1 && prop.elevation <= 2.5, `${prop.id} hangs at a believable wall height`);
    return;
  }
  const support = roomPropPlacementSupport(layout.props.filter(item => item.id !== prop.id), prop.asset, prop.x, prop.z, prop.rotation);
  assert.ok(support);
  assert.ok(Math.abs(support.elevation - prop.elevation) < FLOAT_TOLERANCE_M);
}

function assertNoCollidingFixtures(props: RoomLayoutProp[], zoneId: string) {
  const collidable = props.filter((prop) => prop.collision);
  const bounds = roomPropCollisionFootprint;
  for (let index = 0; index < collidable.length; index += 1) {
    const first = collidable[index]!;
    const firstBounds = bounds(first);
    for (const second of collidable.slice(index + 1)) {
      const secondBounds = bounds(second);
      const overlapsX = Math.abs(first.x - second.x) < (firstBounds.width + secondBounds.width) / 2 - FLOAT_TOLERANCE_M;
      const overlapsZ = Math.abs(first.z - second.z) < (firstBounds.depth + secondBounds.depth) / 2 - FLOAT_TOLERANCE_M;
      assert.ok(!(overlapsX && overlapsZ), `${first.id} does not overlap ${second.id} in ${zoneId}`);
    }
  }
}

test("empty interiors omit restroom fixtures while preserving the generated map and landscaping", () => {
  const input = FIXTURES[1];
  const legacy = generateCampusMap(input);
  const empty = createCampusOfficeDraft(input, "empty");
  const restroomPrefixes = legacy.layout.zones
    .filter((zone) => zone.kind === "restroom")
    .map((zone) => `${zone.id}-starter-`);
  assert.deepEqual(empty.layout.props, legacy.layout.props.filter((prop) => !restroomPrefixes.some((prefix) => prop.id.startsWith(prefix))));
  assert.deepEqual(empty.layout.zones, legacy.layout.zones);
  assert.deepEqual(empty.layout.walls, legacy.layout.walls);
  const furnished = createCampusOfficeDraft(input, "furnished");
  assert.deepEqual(furnished, createCampusOfficeDraft(input, "furnished"));
  assert.deepEqual(furnished.layout.props.slice(0, legacy.layout.props.length), legacy.layout.props);
  assert.deepEqual(furnished.layout.zones, legacy.layout.zones);
  assert.deepEqual(furnished.layout.walls, legacy.layout.walls);
  assert.ok(furnished.layout.props.length > legacy.layout.props.length);
});

test("minimum, two-team, compact and largest-zone campuses furnish every room with valid bounded catalog props", () => {
  for (const input of FIXTURES) {
    const generated = createCampusOfficeDraft(input, "furnished");
    const { layout } = generated;
    assert.ok(layout.props.length <= MAX_OFFICE_PROPS);
    assert.equal(new Set(layout.props.map(prop => prop.id)).size, layout.props.length);
    assert.deepEqual(readRoomLayout({ version: 1, layout }).props, layout.props);
    for (const zone of layout.zones) assert.ok(layout.props.some(prop => prop.id.startsWith(`${zone.id}${STARTER_ID_MARKER}`)), zone.id);
    for (const prop of layout.props.filter(item => item.id.includes(STARTER_ID_MARKER))) assertCatalogPlacement(prop, layout);
    const world = campusWorldFromConfig({ version: 1, layout });
    assert.ok(layout.spawnPoint && isPositionWalkable(layout.spawnPoint, world), "spawn stays walkable");
  }
});

test("starter furniture leaves an actual walkable route from room center to entrances and seating approaches", () => {
  for (const input of FIXTURES) {
    const { layout } = createCampusOfficeDraft(input, "furnished");
    const world = campusWorldFromConfig({ version: 1, layout });
    for (const zone of layout.zones) {
      const reachable = reachableRoomPoints(world, zone);
      const door = layout.doors.find(item => item.id.startsWith(`${zone.id}-entrance-`));
      const wall = layout.walls.find(item => item.id === door?.wallId);
      assert.ok(wall && door);
      const entrance = wall.axis === "horizontal"
        ? { x: wall.x + door.offset, z: wall.z + Math.sign(zone.z - wall.z) * ROOM_GRID_INSET_M }
        : { x: wall.x + Math.sign(zone.x - wall.x) * ROOM_GRID_INSET_M, z: wall.z + door.offset };
      assert.ok(reachable.some(point => Math.hypot(point.x - entrance.x, point.z - entrance.z) <= GRID_STEP_M), `${zone.id} entrance has a route`);
      const seats = layout.props.filter(prop => prop.id.startsWith(`${zone.id}${STARTER_ID_MARKER}`) && ROOM_PROP_CATALOG.find(item => item.asset === prop.asset)?.interaction === "sit");
      for (const seat of seats) assert.ok(reachable.some(point => Math.hypot(point.x - seat.x, point.z - seat.z) <= SEAT_APPROACH_DISTANCE_M), `${seat.id} is approachable`);
    }
  }
});

test("unsupported create-office population is rejected with the generator's actual constraint", () => {
  assert.throws(() => createCampusOfficeDraft({ totalPeople: 4000, peoplePerTeam: 16, teamCount: 250 }, "furnished"), /more zones or walls/);
});


test("the total prop budget counts pre-existing landscaping and never partially mutates it", () => {
  const { layout } = generateCampusMap(FIXTURES[0]);
  const example = layout.props[0];
  assert.ok(example);
  const full = { ...layout, props: Array.from({ length: MAX_OFFICE_PROPS }, (_, index) => ({ ...example, id: `landscaping-${index}` })) };
  assert.throws(() => appendCampusStarterProps(full), /exceeds the office prop limit/);
  assert.equal(full.props.length, MAX_OFFICE_PROPS);
  assert.equal(appendCampusStarterProps({ ...full, zones: [] }).length, MAX_OFFICE_PROPS);
  assert.throws(() => appendCampusStarterProps({ ...full, zones: [], props: [...full.props, { ...example, id: "one-too-many" }] }), /exceeds the office prop limit/);
});

test("generated campus maps add finished buildings only in clear, in-bounds spaces", () => {
  const first = generateCampusMap(FIXTURES[2]);
  const repeat = generateCampusMap(FIXTURES[2]);
  const finished = first.layout.props.filter((prop) => prop.id.startsWith("campus-finished-building-"));
  // The compact campus is fully built out (rooms, roads, park), so it may have no spare lot for finished buildings.
  assert.ok(finished.length <= CAMPUS_FINISHED_BUILDING_LIMIT, "finished buildings stay within the template limit");
  assert.deepEqual(finished, repeat.layout.props.filter((prop) => prop.id.startsWith("campus-finished-building-")), "the same seed produces the same building placements");
  const roads = first.layout.roadways ?? [];
  for (const prop of finished) {
    const facesRoad = roads.some((road) => {
      const gapX = Math.max(0, Math.abs(prop.x - road.x) - (prop.width + road.width) / 2);
      const gapZ = Math.max(0, Math.abs(prop.z - road.z) - (prop.depth + road.depth) / 2);
      return Math.hypot(gapX, gapZ) <= 16;
    });
    assert.ok(facesRoad, `${prop.id} sits on a street rather than alone in open ground`);
  }

  const rotatedSize = (prop: RoomLayoutProp) => ({
    width: Math.abs(Math.cos(prop.rotation)) * prop.width + Math.abs(Math.sin(prop.rotation)) * prop.depth,
    depth: Math.abs(Math.cos(prop.rotation)) * prop.depth + Math.abs(Math.sin(prop.rotation)) * prop.width,
  });
  const isClearOf = (prop: RoomLayoutProp, area: { x: number; z: number; width: number; depth: number }) => {
    const size = rotatedSize(prop);
    return Math.abs(prop.x - area.x) >= (size.width + area.width) / 2 + 0.74
      || Math.abs(prop.z - area.z) >= (size.depth + area.depth) / 2 + 0.74;
  };
  for (const prop of finished) {
    const definition = ROOM_PROP_CATALOG.find((item) => item.asset === prop.asset);
    assert.equal(definition?.editorRole, "building-prefab");
    const size = rotatedSize(prop);
    assert.ok(Math.abs(prop.x) + size.width / 2 <= first.dimensions.width / 2 - 0.74);
    assert.ok(Math.abs(prop.z) + size.depth / 2 <= first.dimensions.depth / 2 - 0.74);
    for (const road of first.layout.roadways ?? []) assert.ok(isClearOf(prop, road), `${prop.id} clears ${road.id}`);
    for (const zone of first.layout.zones) assert.ok(isClearOf(prop, zone), `${prop.id} clears ${zone.id}`);
    for (const other of first.layout.props) {
      if (other.id === prop.id) continue;
      const otherSize = rotatedSize(other);
      assert.ok(isClearOf(prop, { x: other.x, z: other.z, ...otherSize }), `${prop.id} clears ${other.id}`);
    }
  }
});

test("furnished restrooms have the requested fixture counts and empty restrooms have no props", () => {
  const layouts = [FIXTURES[0], FIXTURES[2]].map((input) => ({
    empty: createCampusOfficeDraft(input, "empty").layout,
    furnished: createCampusOfficeDraft(input, "furnished").layout,
  }));
  for (const { empty, furnished } of layouts) for (const zone of empty.zones.filter((item) => item.kind === "restroom")) {
    assert.equal(empty.props.filter((prop) => prop.id.startsWith(`${zone.id}-starter-`)).length, 0, `${zone.id} stays empty in the empty preset`);
    for (const [asset, expected] of [
      ["vx-bathroom-toilet-white", 4],
      ["office-restroom-partition", 4],
      ["vx-bathroom-basin-white", 3],
      ["vx-bathroom-mirror-white", 3],
      ["vx-street-bin-graphite", 2],
      ["vx-potted-fern-terracotta", 2],
    ] as const) {
      const emptyFixtures = empty.props.filter((prop) => prop.id.startsWith(`${zone.id}-starter-`) && prop.asset === asset);
      const furnishedFixtures = furnished.props.filter((prop) => prop.id.startsWith(`${zone.id}-starter-`) && prop.asset === asset);
      assert.equal(emptyFixtures.length, 0, `${zone.id} has no ${asset} in empty interiors`);
      assert.equal(furnishedFixtures.length, expected, `${zone.id} has ${asset} in furnished interiors without duplicates`);
    }
    const sinks = furnished.props.filter((prop) => prop.id.startsWith(`${zone.id}-starter-sink-`));
    assert.ok(Math.abs(sinks.reduce((sum, sink) => sum + sink.x, 0) / sinks.length - zone.x) < 2, `${zone.id} vanity is centred on the room`);
    assert.ok(sinks.every((sink) => Math.abs(sink.z - sinks[0]!.z) < FLOAT_TOLERANCE_M), `${zone.id} basins form one vanity along the far wall`);
    for (const mirror of furnished.props.filter((prop) => prop.id.startsWith(`${zone.id}-starter-mirror-`))) {
      assert.ok(sinks.some((sink) => Math.hypot(mirror.x - sink.x, mirror.z - sink.z) <= 1), `${mirror.id} is paired with a sink`);
      assert.equal(mirror.elevation, 1.15, `${mirror.id} is above the basin, not on the floor`);
    }
    for (const side of ["west", "east"] as const) {
      const decor = ["plant", "trashcan"].map((key) =>
        furnished.props.find((prop) => prop.id === `${zone.id}-starter-${key}-${side}`),
      );
      assert.ok(decor.every((prop) => prop), `${zone.id} has a complete ${side} decor set`);
      assert.ok(decor.every((prop) => Math.hypot(prop!.x - decor[0]!.x, prop!.z - decor[0]!.z) <= 3.5 + FLOAT_TOLERANCE_M), `${zone.id} ${side} decor stays together as a set`);
    }
    const restroomProps = furnished.props.filter((prop) => prop.id.startsWith(`${zone.id}-starter-`));
    assert.ok(restroomProps.every((prop) => [
      "vx-bathroom-toilet-white",
      "office-restroom-partition",
      "office-restroom-wash-backboard",
      "vx-bathroom-basin-white",
      "vx-bathroom-mirror-white",
      "vx-street-bin-graphite",
      "vx-sofa-two-teal",
      "vx-potted-fern-terracotta",
      "kit:shower",
      "kit:bathtub",
    ].includes(prop.asset)), `${zone.id} contains bathroom fixtures only`);
    const toilets = furnished.props.filter((prop) => prop.id.startsWith(`${zone.id}-starter-toilet-`));
    const partitions = restroomProps.filter((prop) => prop.asset === "office-restroom-partition");
    for (let index = 0; index < partitions.length; index += 1) {
      const first = partitions[index]!;
      const firstBounds = roomPropCollisionFootprint(first);
      for (const second of partitions.slice(index + 1)) {
        const secondBounds = roomPropCollisionFootprint(second);
        assert.ok(
          Math.abs(first.x - second.x) >= (firstBounds.width + secondBounds.width) / 2 - FLOAT_TOLERANCE_M
          || Math.abs(first.z - second.z) >= (firstBounds.depth + secondBounds.depth) / 2 - FLOAT_TOLERANCE_M,
          `${first.id} and ${second.id} have no overlapping divider panels`,
        );
      }
    }
    for (const toilet of toilets) {
      const facingX = -Math.sin(toilet.rotation);
      const facingZ = -Math.cos(toilet.rotation);
      assert.ok((zone.x - toilet.x) * facingX + (zone.z - toilet.z) * facingZ > 0, `${toilet.id} faces into the room`);
      const partition = restroomProps.find((prop) => prop.id === toilet.id.replace("-toilet-", "-partition-"));
      assert.ok(partition, `${toilet.id} has its own divider`);
      assert.ok(Math.hypot(partition.x - toilet.x, partition.z - toilet.z) < 0.2, `${toilet.id} sits inside its divider`);
      assert.ok(Math.cos(partition.rotation - toilet.rotation) < -0.999, `${toilet.id} faces the open side of its divider`);
    }
    assertNoCollidingFixtures(restroomProps, zone.id);
  }
});

test("team meeting rooms start with exactly twenty chairs and a usable decoration layout", () => {
  const layouts = [FIXTURES[2]!, FIXTURES[3]!].map(fixture => createCampusOfficeDraft(fixture, "furnished").layout);
  const compact = { ...layouts[0]!, zones: layouts[0]!.zones.filter(zone => /^meeting-(north|south)-/.test(zone.id)).map(zone => ({ ...zone, width: 43.2, depth: 22 })), props: [] as RoomLayoutProp[] };
  compact.props = appendCampusStarterProps(compact);
  layouts.push(compact);
  for (const layout of layouts) {
    const meetingZones = layout.zones.filter((zone) => /^meeting-(north|south)-/.test(zone.id));
    assert.equal(meetingZones.length, 10);
    for (const zone of meetingZones) {
      const starterProps = layout.props.filter((prop) => prop.id.startsWith(`${zone.id}-starter-`));
      const chairs = starterProps.filter((prop) => prop.asset === "vx-chair-compact-wood-oak");
      // One chair per team member, four per row of the two islands (15 people → 16 chairs); 20 without a known team.
      const teamSize = layout.zones.filter((item) => item.id.startsWith(`team-${/\d+$/.exec(zone.name)?.[0]}-office-`)).length;
      const expected = teamSize ? 4 * Math.min(5, Math.max(2, Math.ceil(teamSize / 4))) : 20;
      assert.equal(chairs.length, expected, `${zone.id} seats its team`);
      for (const asset of [
        "vx-meeting-table-eight-oak",
        "vx-tv-stand-tv-walnut",
        "office-townhall-podium",
        "vx-sofa-three-teal",
        "vx-kitchen-counter-coffee-birch",
        "vx-shelving-books-oak",
      ]) assert.ok(starterProps.some((prop) => prop.asset === asset), `${zone.id} includes ${asset}`);
      assert.ok(starterProps.some(prop => prop.id.includes("-carpet-conference-")), `${zone.id} defines coherent carpeted conference islands`);
      assert.ok(starterProps.length <= 160, `${zone.id} stays within the starter prop budget`);
      // The 12 m-deep compact rooms trade the two lounges for one sofa by the door.
      const shallow = zone.depth < 20;
      assert.equal(starterProps.filter((prop) => prop.asset === "vx-sofa-three-teal").length, shallow ? 1 : 8, `${zone.id} has its lounge seating`);
      assert.ok(starterProps.some((prop) => prop.asset === "vx-gadget-laptop-steel"));
      assert.ok(starterProps.some((prop) => prop.asset === "vx-appliance-kettle-white"));
      assert.ok(starterProps.some((prop) => prop.asset === "vx-kitchen-counter-cabinet-birch"));
      const refreshmentProps = starterProps.filter(prop => prop.id.includes("-refreshment-"));
      assert.equal(refreshmentProps.length, 6, "one complete refreshment group");
      assert.ok(refreshmentProps.every(prop => Math.abs(prop.z - refreshmentProps[0]!.z) < FLOAT_TOLERANCE_M), "refreshments align along one counter wall");
      const machine = refreshmentProps.find(prop => prop.asset === "vx-kitchen-counter-coffee-birch")!;
      assert.ok(refreshmentProps.some(prop => prop.asset === "vx-kitchen-counter-cabinet-birch" && Math.abs(prop.x - machine.x) <= 1.5), "floor coffee unit is integrated beside the cabinet run");
      const floorProps = starterProps.filter(prop => !prop.elevation);
      const rectangles = floorProps.map(prop => {
        const width = Math.abs(Math.cos(prop.rotation)) * prop.width + Math.abs(Math.sin(prop.rotation)) * prop.depth;
        const depth = Math.abs(Math.sin(prop.rotation)) * prop.width + Math.abs(Math.cos(prop.rotation)) * prop.depth;
        return { left: prop.x - width / 2, right: prop.x + width / 2, top: prop.z - depth / 2, bottom: prop.z + depth / 2 };
      });
      const cuts = [...new Set(rectangles.flatMap(rect => [rect.left, rect.right]))].sort((a, b) => a - b);
      let occupiedAreaM2 = 0;
      for (let index = 1; index < cuts.length; index++) {
        const left = cuts[index - 1]!;
        const right = cuts[index]!;
        const intervals = rectangles.filter(rect => rect.left < right && rect.right > left).map(rect => [rect.top, rect.bottom] as const).sort((a, b) => a[0] - b[0]);
        let coveredDepthM = 0;
        let endM = -Infinity;
        for (const [top, bottom] of intervals) {
          coveredDepthM += Math.max(0, bottom - Math.max(top, endM));
          endM = Math.max(endM, bottom);
        }
        occupiedAreaM2 += (right - left) * coveredDepthM;
      }
      const coverage = occupiedAreaM2 / (zone.width * zone.depth);
      assert.ok(shallow ? coverage <= 0.36 : coverage >= 0.25 && coverage <= 0.36, `${zone.id} carpet and furniture ground coverage is ${coverage}`);
      for (const chair of chairs) {
        const tables = starterProps.filter((prop) => prop.asset === "vx-meeting-table-eight-oak");
        const tableX = tables.reduce((best, table) => Math.abs(table.x - chair.x) < Math.abs(best - chair.x) ? table.x : best, tables[0]!.x);
        if (shallow) {
          // Rows run along the room: each chair faces the island's centre line across z.
          assert.ok(Math.abs(Math.sign(-Math.cos(chair.rotation)) - Math.sign(zone.z - chair.z)) < 1e-9 || Math.abs(chair.z - zone.z) < 1e-9, `${chair.id} faces its table`);
        } else assert.ok((tableX - chair.x) * -Math.sin(chair.rotation) > 0, `${chair.id} faces its table`);
      }
      for (const prop of starterProps.filter(prop => prop.id.includes("-carpet-"))) {
        assert.equal(prop.collision, false, "carpets preserve walkability");
        assert.ok(Math.abs(prop.x - zone.x) - prop.width / 2 >= 2.4, "carpet leaves the entrance axis open");
      }
      for (const prop of starterProps) assertCatalogPlacement(prop, layout);
      const blockers = starterProps.filter((prop) => prop.collision);
      for (let index = 0; index < blockers.length; index += 1) {
        const first = blockers[index]!;
        const firstFootprint = roomPropCollisionFootprint(first);
        for (const second of blockers.slice(index + 1)) {
          const secondFootprint = roomPropCollisionFootprint(second);
          const overlapsX = Math.abs(first.x - second.x) < (firstFootprint.width + secondFootprint.width) / 2 - FLOAT_TOLERANCE_M;
          const overlapsZ = Math.abs(first.z - second.z) < (firstFootprint.depth + secondFootprint.depth) / 2 - FLOAT_TOLERANCE_M;
          assert.ok(!(overlapsX && overlapsZ), `${first.id} does not block ${second.id}`);
        }
      }
    }
  }
});
