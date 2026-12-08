import assert from "node:assert/strict";
import test from "node:test";
import { arePlayersNearby, CAMPUS_LAYOUT, CAMPUS_WORLD, campusPropPlacements, campusWorldFromConfig, isPositionWalkable, isValidMovementInput, isRoomWallProp, movePlayer, ROOM_PROP_CATALOG, ROOM_WALL_MODEL_ASSETS, roomPropCollisionClearanceRadius, roomPropCollisionFootprint, roomWorldFromConfig, screenMovementToWorld, WORLD } from "./index.ts";
import { generateCampusMap } from "./campusMapGenerator.ts";

test("normalizes diagonal movement to the configured walk speed", () => {
  const result = movePlayer({ x: 0, z: 0 }, { x: 1, z: 1 }, 0.1);
  assert.ok(Math.abs(Math.hypot(result.x, result.z) - WORLD.movementSpeed * 0.1) < 1e-9);
});

test("clamps movement to the office boundary", () => {
  const result = movePlayer({ x: 11.5, z: 0 }, { x: 1, z: 0 }, 1);
  assert.equal(result.x, WORLD.width / 2 - WORLD.playerRadius);
});

test("cannot tunnel through the north wall during a long time step", () => {
  const result = movePlayer({ x: 0, z: -3.4 }, { x: 0, z: -1 }, 0.5);
  assert.ok(isPositionWalkable(result));
  assert.ok(result.z > -4.2);
});

test("slides along desk obstruction without entering it", () => {
  const start = { x: -6.6, z: -5.8 };
  assert.ok(isPositionWalkable(start));
  const result = movePlayer(start, { x: -1, z: 0.35 }, 0.5);
  assert.ok(isPositionWalkable(result));
  assert.ok(result.z > start.z);
});

test("accepts only finite bounded movement input", () => {
  assert.equal(isValidMovementInput({ x: 1, z: -1 }), true);
  assert.equal(isValidMovementInput({ x: 1.01, z: 0 }), false);
  assert.equal(isValidMovementInput({ x: Number.NaN, z: 0 }), false);
  assert.equal(isValidMovementInput(null), false);
});

test("accepts optional finite facing yaw and rejects invalid aim values", () => {
  const idleInput = { x: 0, z: 0 };
  for (const facingYaw of [undefined, 0, Math.PI, -Math.PI, Number.MAX_VALUE]) {
    assert.equal(isValidMovementInput({ ...idleInput, facingYaw }), true);
  }
  for (const facingYaw of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, "0", null, false, {}]) {
    assert.equal(isValidMovementInput({ ...idleInput, facingYaw }), false);
  }
  assert.equal(isValidMovementInput({ ...idleInput, x: Number.NaN, facingYaw: Math.PI }), false);
});

test("uses the configured proximity radius inclusively", () => {
  assert.equal(arePlayersNearby({ x: 0, z: 0 }, { x: WORLD.proximityRadius, z: 0 }), true);
  assert.equal(arePlayersNearby({ x: 0, z: 0 }, { x: WORLD.proximityRadius + 0.01, z: 0 }), false);
});

test("converts forward and right movement relative to the camera yaw", () => {
  const forwardAtYawZero = screenMovementToWorld({ x: 0, z: 1 }, 0);
  assert.ok(Math.abs(forwardAtYawZero.x) < 1e-9);
  assert.ok(Math.abs(forwardAtYawZero.z + 1) < 1e-9);

  const forwardAtQuarterTurn = screenMovementToWorld({ x: 0, z: 1 }, Math.PI / 2);
  assert.ok(Math.abs(forwardAtQuarterTurn.x + 1) < 1e-9);
  assert.ok(Math.abs(forwardAtQuarterTurn.z) < 1e-9);
});

test("every placed Campus furniture prop has a matching collision footprint", () => {
  for (const room of CAMPUS_LAYOUT.rooms) {
    const expected = campusPropPlacements(room).filter((prop) => prop.collision);
    if (!expected.length) continue;
    for (const prop of expected) {
      const x = room.x - CAMPUS_LAYOUT.floors[0]!.width / 2 + prop.x;
      const z = room.z - CAMPUS_LAYOUT.floors[0]!.depth / 2 + prop.z;
      assert.ok(CAMPUS_WORLD.obstacles.some((blocker) =>
        Math.abs(blocker.x - x) < 1e-9 && Math.abs(blocker.z - z) < 1e-9 &&
        Math.abs(blocker.width - prop.collisionWidth) < 1e-9 && Math.abs(blocker.depth - prop.collisionDepth) < 1e-9
      ), `missing blocker for ${room.id}/${prop.asset}`);
    }
  }
});

test("empty campus layout does not create phantom furniture collision", () => {
  assert.equal(CAMPUS_LAYOUT.rooms.length, 0);
  assert.equal(CAMPUS_WORLD.obstacles.length, 0);
  assert.equal(isPositionWalkable({ x: 0, z: 0 }, CAMPUS_WORLD), true);
});

test("every wall model id resolves to one catalog asset", () => {
  assert.equal(new Set(ROOM_WALL_MODEL_ASSETS).size, ROOM_WALL_MODEL_ASSETS.length);
  for (const asset of ROOM_WALL_MODEL_ASSETS) {
    const definition = ROOM_PROP_CATALOG.find((item) => item.asset === asset);
    assert.ok(definition, `missing wall model catalog entry ${asset}`);
    assert.ok(definition.modelUrl || definition.model || definition.geometry, `wall model ${asset} has no source model`);
  }
});

test("generated campus maps use varied voxel greenery and accept repeatable seeds", () => {
  const inputs = { totalPeople: 150, peoplePerTeam: 15, teamCount: 10 };
  const first = generateCampusMap({ ...inputs, seed: 1234 });
  const repeat = generateCampusMap({ ...inputs, seed: 1234 });
  const different = generateCampusMap({ ...inputs, seed: 5678 });
  const natureProps = first.layout.props.filter((prop) => /^vx-(tree|rock|flower-bed)-/.test(prop.asset));
  assert.ok(new Set(natureProps.map((prop) => prop.asset)).size >= 4, "one map should mix multiple natural asset types");
  assert.equal(first.layout.walls.filter((wall) => wall.asset).length, 0, "generated rooms use finish walls only");
  assert.deepEqual(first.layout.props, repeat.layout.props, "the same seed should reproduce the same generated props");
  assert.notDeepEqual(first.layout.props, different.layout.props, "a new seed should produce a different decoration layout");
});

test("all generated roads connect to one continuous network", () => {
  for (const [teamCount, peoplePerTeam] of [[10, 15], [4, 15], [2, 15], [1, 15], [15, 15], [10, 10]] as const) {
    const { layout } = generateCampusMap({ totalPeople: teamCount * peoplePerTeam, peoplePerTeam, teamCount, seed: 1 });
    const roads = layout.roadways ?? [];
    const neighbors = roads.map(() => [] as number[]);
    for (let first = 0; first < roads.length; first += 1) for (let second = first + 1; second < roads.length; second += 1) {
      const a = roads[first]!;
      const b = roads[second]!;
      const touches = Math.abs(a.x - b.x) <= (a.width + b.width) / 2 + 0.001
        && Math.abs(a.z - b.z) <= (a.depth + b.depth) / 2 + 0.001;
      if (touches) { neighbors[first]!.push(second); neighbors[second]!.push(first); }
    }
    const connected = new Set<number>([0]);
    const pending = [0];
    while (pending.length) for (const next of neighbors[pending.pop()!]!) if (!connected.has(next)) { connected.add(next); pending.push(next); }
    assert.equal(connected.size, roads.length, `disconnected road segments for ${teamCount} teams × ${peoplePerTeam} people`);
  }
});

test("saved room prop layout drives server collision and supports non-blocking decor", () => {
  const world = roomWorldFromConfig({ layout: { version: 1, props: [
    { id: "desk-1", asset: "vx-desk-computer-oak", x: 1, z: 2, rotation: 0, collision: true },
    { id: "screen-1", asset: "vx-gadget-laptop-graphite", x: 1, z: 2, rotation: 0, collision: false },
  ], zones: [] } });
  assert.equal(world.obstacles.length, 1);
  assert.equal(isPositionWalkable({ x: 1, z: 2 }, world), false);
  assert.equal(isPositionWalkable({ x: 1, z: 3 }, world), true);
  const stopped = movePlayer({ x: 1, z: 3 }, { x: 0, z: -1 }, 0.5, world);
  assert.ok(stopped.z > 2.38);
  assert.equal(roomWorldFromConfig({ version: 1 }).obstacles, WORLD.obstacles);
});

test("saved office map props use campus coordinates for server collision", () => {
  const world = campusWorldFromConfig({ version: 1, layout: { version: 1, props: [
    { id: "desk-1", asset: "vx-desk-computer-oak", x: 43, z: 53, rotation: 0, collision: true },
    { id: "screen-1", asset: "vx-gadget-laptop-graphite", x: 43, z: 53, rotation: 0, collision: false },
  ], zones: [] } });
  assert.equal(world.obstacles.length, CAMPUS_WORLD.obstacles.length + 1);
  assert.equal(isPositionWalkable({ x: 43, z: 53 }, world), false);
  assert.equal(isPositionWalkable({ x: 43, z: 54 }, world), true);
  const stopped = movePlayer({ x: 43, z: 54 }, { x: 0, z: -1 }, 0.5, world);
  assert.ok(stopped.z > 53.38);
});

test("wall-mounted decor is never part of the wall collision set", () => {
  assert.equal(isRoomWallProp({ asset: "office-wall-shelf" }), false);
  assert.equal(isRoomWallProp({ asset: "vx-wall-art-landscape-oak" }), false);
});

test("multiple small props fit side by side on a single-cell table", async () => {
  const { createRoomPropSupportIndex, roomPropPlacementSupport } = await import("./index.ts");
  const item = ROOM_PROP_CATALOG.find((prop) => prop.asset === "vx-decor-books-teal")!;
  const table = { id: "table", asset: "vx-desk-computer-oak", x: 0, z: 0, width: 1, depth: 1, rotation: 0, collision: true };
  const index = createRoomPropSupportIndex([table]);
  for (const z of [-0.25, 0.25]) {
    assert.equal(roomPropPlacementSupport([table], item.asset, 0, z)?.prop.id, table.id);
    assert.equal(index.find(item.asset, 0, z)?.prop.id, table.id);
  }
  assert.equal(index.find(item.asset, 0, 0.49), null);
});

test("vehicles and narrow props use model dimensions for collision", () => {
  const car = { asset: "vehicle-speedster", width: 3, depth: 5, rotation: 0 };
  assert.deepEqual(roomPropCollisionFootprint(car), { width: 1.2, depth: 2.2 });
  const rotated = roomPropCollisionFootprint({ ...car, rotation: Math.PI / 2 });
  assert.ok(Math.abs(rotated.width - 2.2) < 1e-9);
  assert.ok(Math.abs(rotated.depth - 1.2) < 1e-9);

});

test("seat collision follows the seat's own footprint, shrunk a little so people can squeeze past", () => {
  const chairDef = ROOM_PROP_CATALOG.find((item) => item.asset === "vx-chair-compact-wood-oak")!;
  const chair = roomPropCollisionFootprint({ asset: chairDef.asset, width: chairDef.width, depth: chairDef.depth, rotation: 0 });
  assert.ok(Math.abs(chair.width - chairDef.collisionWidth! * 0.9) < 1e-9);
  const sofaDef = ROOM_PROP_CATALOG.find((item) => item.asset === "vx-sofa-two-teal")!;
  const sofa = roomPropCollisionFootprint({ asset: sofaDef.asset, width: sofaDef.width, depth: sofaDef.depth, rotation: Math.PI / 2 });
  assert.ok(Math.abs(sofa.depth - sofaDef.collisionWidth! * 0.9) < 1e-9, "a turned sofa swaps its footprint");
  assert.equal(roomPropCollisionClearanceRadius({ asset: chairDef.asset }), 0.2);
  assert.equal(roomPropCollisionClearanceRadius({ asset: "vx-desk-computer-oak" }), CAMPUS_WORLD.playerRadius);
});

test("voxel desks and tables hold tabletop items, and small voxel items sit on them", () => {
  const definition = (asset: string) => ROOM_PROP_CATALOG.find((entry) => entry.asset === asset)!;
  for (const asset of ["vx-desk-computer-oak", "vx-meeting-table-eight-oak", "vx-dining-table-four-oak"]) assert.equal(definition(asset).supportsPlacement, "tabletop", asset);
  for (const asset of ["vx-gadget-laptop-graphite", "vx-decor-books-teal", "vx-appliance-kettle-white"]) assert.equal(definition(asset).placementClass, "small", asset);
  assert.equal(definition("vx-shelving-books-oak").supportsPlacement, "shelf-top");
});

test("weapon actions have server-enforceable range and cadence by category", async () => {
  const { weaponAction, WEAPON_PRESETS } = await import("./weaponPresets.js");
  assert.equal(WEAPON_PRESETS.length, 20);
  assert.deepEqual(weaponAction("blaster-a"), { kind: "blaster", rangeM: 10, cooldownMs: 220 });
  assert.deepEqual(weaponAction("weapon-bow"), { kind: "bow", rangeM: 10, cooldownMs: 700 });
  assert.deepEqual(weaponAction("weapon-enma"), { kind: "blade", rangeM: 2, cooldownMs: 450 });
  assert.deepEqual(weaponAction("weapon-halberd"), { kind: "staff", rangeM: 2.5, cooldownMs: 600 });
  assert.ok(WEAPON_PRESETS.every(weapon => weaponAction(weapon.id).kind !== "blaster"));
});
