import assert from "node:assert/strict";
import test from "node:test";
import {
  CAMPUS_WORLD,
  ghostCollisionWorld,
  isPositionWalkable,
  makeBlockerGrid,
  ROOM_PROP_CATALOG,
  type RoomLayout,
  type RoomLayoutProp,
  type WorldConfig,
} from "./index.js";
import { VehicleCollisionIndex, vehiclePoseOverrides } from "./vehicleCollisionIndex.js";

const VEHICLE = ROOM_PROP_CATALOG.find((entry) => entry.vehicleId === "vehicle-speedster")!;
const car = (id: string, x: number): RoomLayoutProp => ({
  id,
  asset: VEHICLE.asset,
  x,
  z: 0,
  width: VEHICLE.width,
  depth: VEHICLE.depth,
  rotation: 0,
  collision: true,
});
const layout = (props: RoomLayoutProp[]): RoomLayout => ({
  version: 1,
  dimensions: { width: 50, depth: 50 },
  props,
  walls: [],
  doors: [],
  zones: [],
});

test("static map collision stays cached while vehicle spatial blockers move and filter only the driver's car", () => {
  const config = { version: 1, layout: layout([car("car-a", 0), car("car-b", 10)]) };
  const index = new VehicleCollisionIndex();
  const initial = index.update(config, config.layout, 1, new Map());
  assert.equal(isPositionWalkable({ x: 0, z: 0 }, initial), false);
  assert.equal(isPositionWalkable({ x: 10, z: 0 }, initial), false);

  const drivingA = { ...initial, excludedVehiclePropId: "car-a" };
  assert.equal(isPositionWalkable({ x: 0, z: 0 }, drivingA), true, "driver can start inside own vehicle footprint");
  assert.equal(isPositionWalkable({ x: 10, z: 0 }, drivingA), false, "other parked vehicle still blocks");
  const staticGrid = initial.collisionGrid;
  const dynamicGrid = initial.dynamicCollisionGrid;

  const moved = index.update(config, config.layout, 1, new Map([["car-a", { x: 4, z: 0, rotation: 0 }]]));
  assert.equal(moved.collisionGrid, staticGrid, "vehicle movement must not rebuild static map collision");
  assert.notEqual(moved.dynamicCollisionGrid, dynamicGrid, "changed vehicle pose refreshes dynamic buckets");
  assert.equal(isPositionWalkable({ x: 0, z: 0 }, moved), true, "old vehicle footprint is removed");
  assert.equal(isPositionWalkable({ x: 4, z: 0 }, moved), false, "new vehicle footprint blocks");
  assert.equal(
    index.update(config, config.layout, 1, new Map([["car-a", { x: 4, z: 0, rotation: 0 }]])),
    moved,
    "unchanged poses reuse the world and grid",
  );

  const editedLayout = layout([car("car-a", 4), car("car-b", 16)]);
  const edited = index.update({ version: 1, layout: editedLayout }, editedLayout, 2, new Map());
  assert.notEqual(edited.collisionGrid, staticGrid, "accepted map revision rebuilds the static grid");
  assert.equal(isPositionWalkable({ x: 10, z: 0 }, edited), true, "old parked position is invalidated");
  assert.equal(isPositionWalkable({ x: 16, z: 0 }, edited), false, "edited map position is indexed");
});

test("dynamic-only collision worlds retain static array blockers and exclude only the driver's vehicle", () => {
  const world: WorldConfig = {
    ...CAMPUS_WORLD,
    width: 30,
    depth: 30,
    walls: [{ x: -8, z: 0, width: 1, depth: 4 }],
    obstacles: [{ x: -3, z: 0, width: 2, depth: 2 }],
    collisionGrid: undefined,
    dynamicCollisionGrid: makeBlockerGrid([
      { x: 3, z: 0, width: 2, depth: 2, vehiclePropId: "own-car" },
      { x: 8, z: 0, width: 2, depth: 2, vehiclePropId: "other-car" },
    ]),
    excludedVehiclePropId: "own-car",
  };
  assert.equal(isPositionWalkable({ x: -8, z: 0 }, world), false, "static wall array is still queried");
  assert.equal(isPositionWalkable({ x: -3, z: 0 }, world), false, "static obstacle array is still queried");
  assert.equal(isPositionWalkable({ x: 3, z: 0 }, world), true, "own dynamic vehicle is excluded");
  assert.equal(isPositionWalkable({ x: 8, z: 0 }, world), false, "other dynamic vehicles still block");
});

test("parked holders override saved poses, disappear back to saved poses, and ghost passes every car", () => {
  const config = { version: 1, layout: layout([car("car-a", 0)]) };
  const index = new VehicleCollisionIndex();
  const parked = { vehicleId: "", vehiclePropId: "car-a", vehiclePropX: 5, vehiclePropZ: 0, vehiclePropRotation: 0 };
  const world = index.update(config, config.layout, 1, vehiclePoseOverrides([parked]));
  assert.equal(isPositionWalkable({ x: 0, z: 0 }, world), true);
  assert.equal(isPositionWalkable({ x: 5, z: 0 }, world), false);
  assert.equal(isPositionWalkable({ x: 5, z: 0 }, ghostCollisionWorld(world)), true);
  const restored = index.update(config, config.layout, 1, vehiclePoseOverrides([]));
  assert.equal(isPositionWalkable({ x: 0, z: 0 }, restored), false);
  assert.equal(isPositionWalkable({ x: 5, z: 0 }, restored), true);
});

test("aircraft and winged mounts retain ground collision and only exclude their own driver", () => {
  for (const asset of ["aircraft-jet", "mount-pegasus"]) {
    const def = ROOM_PROP_CATALOG.find(item => item.asset === asset)!;
    const placed = { ...car("flying", 0), asset, width: def.width, depth: def.depth };
    const map = layout([placed]);
    const index = new VehicleCollisionIndex();
    const world = index.update({ version: 1, layout: map }, map, 1, new Map());
    assert.equal(index.vehicleIdForProp("flying"), asset);
    assert.equal(isPositionWalkable({ x: 0, z: 0 }, world), false);
    assert.equal(isPositionWalkable({ x: 0, z: 0 }, { ...world, excludedVehiclePropId: "flying" }), true);
  }
});
