import assert from "node:assert/strict";
import test from "node:test";
import {
  ghostCollisionWorld,
  isPositionWalkable,
  ROOM_PROP_CATALOG,
  type RoomLayout,
} from "@gammyverse/shared";
import { ManualCollision } from "./manualCollision";
const vehicle = ROOM_PROP_CATALOG.find(
  (one) => one.vehicleId === "vehicle-speedster",
)!;
const layout: RoomLayout = {
  version: 1,
  dimensions: { width: 50, depth: 50 },
  walls: [],
  doors: [],
  zones: [],
  props: [
    {
      id: "car",
      asset: vehicle.asset,
      x: 0,
      z: 0,
      width: vehicle.width,
      depth: vehicle.depth,
      rotation: 0,
      collision: true,
    },
  ],
};
test("live parked vehicle blockers replace the saved position and ghost mode passes through the current car", () => {
  const collision = new ManualCollision(),
    people = new Map([
      [
        "holder",
        {
          hasDetailedPosition: true,
          vehiclePropId: "car",
          vehiclePropX: 5,
          vehiclePropZ: 0,
          vehiclePropRotation: 0,
        },
      ],
    ]);
  const world = collision.world(layout, people);
  assert.equal(isPositionWalkable({ x: 0, z: 0 }, world), true);
  assert.equal(isPositionWalkable({ x: 5, z: 0 }, world), false);
  assert.equal(
    isPositionWalkable({ x: 5, z: 0 }, ghostCollisionWorld(world)),
    true,
  );
  assert.equal(collision.world(layout, people), world);
  const moved = collision.world(
    layout,
    new Map([["holder", { ...people.get("holder")!, vehiclePropX: 10 }]]),
  );
  assert.equal(isPositionWalkable({ x: 5, z: 0 }, moved), true);
  assert.equal(isPositionWalkable({ x: 10, z: 0 }, moved), false);
  assert.equal(moved.collisionGrid, world.collisionGrid);
});
test("coarse culled holders never introduce a phantom vehicle pose and missing overrides fall back to saved parking", () => {
  const collision = new ManualCollision();
  const coarse = new Map([
    [
      "holder",
      {
        hasDetailedPosition: false,
        vehiclePropId: "car",
        vehiclePropX: 15,
        vehiclePropZ: 0,
        vehiclePropRotation: 0,
      },
    ],
  ]);
  const world = collision.world(layout, coarse);
  assert.equal(isPositionWalkable({ x: 0, z: 0 }, world), false);
  assert.equal(isPositionWalkable({ x: 15, z: 0 }, world), true);
  assert.equal(
    collision.world(layout, new Map()).dynamicCollisionGrid,
    world.dynamicCollisionGrid,
  );
});

test("a distant coarse marker at zero cannot manufacture a vehicle at the origin", () => {
  const collision = new ManualCollision(),
    parked: RoomLayout = { ...layout, props: [{ ...layout.props[0]!, x: 10 }] };
  const world = collision.world(
    parked,
    new Map([
      [
        "distant",
        {
          hasDetailedPosition: false,
          vehiclePropId: "car",
          vehiclePropX: 0,
          vehiclePropZ: 0,
          vehiclePropRotation: 0,
        },
      ],
    ]),
  );
  assert.equal(isPositionWalkable({ x: 0, z: 0 }, world), true);
  assert.equal(isPositionWalkable({ x: 10, z: 0 }, world), false);
});
