import assert from "node:assert/strict";
import test from "node:test";
import { PlayerState, travelSpeedMps } from "@gammyverse/shared";
import { createJourneyRoute } from "./journeyRoute.js";
import { withWalkRoom } from "./walkRoomKit.js";

for (const asset of ["car-rally-buggy", "bike-dirt", "aircraft-jet", "mount-pegasus"]) {
  test(`the new ${asset} uses authoritative pickup distance and exclusive rider occupancy`, () => withWalkRoom({
    layout: { dimensions: { width: 60, depth: 60 }, props: [
      { id: "pickup", asset, x: 0, z: 0, rotation: 0, width: 2, depth: 2.4, collision: true },
    ] },
    people: { ann: { x: -1.5, z: 0 }, bob: { x: 1.5, z: 0 }, far: { x: 15, z: 0 } },
  }, async kit => {
    await kit.say("far", "vehicle-interact", { propId: "pickup" });
    assert.equal(kit.player("far").vehicleId, "");
    await kit.say("ann", "vehicle-interact", { propId: "pickup", x: 20, z: 20 });
    assert.equal(kit.player("ann").vehicleId, asset);
    assert.equal(kit.player("ann").vehiclePropX, 0, "client coordinates never position the vehicle");
    await kit.say("bob", "vehicle-interact", { propId: "pickup" });
    assert.equal(kit.player("bob").vehicleId, "");
    await kit.say("ann", "vehicle-interact", { propId: "pickup" });
    assert.equal(kit.player("ann").vehicleId, "");
    await kit.say("bob", "vehicle-interact", { propId: "pickup" });
    assert.equal(kit.player("bob").vehicleId, asset);
  }));
}

test("only one player holds a mount's live position after riders swap", () => withWalkRoom({
  layout: { dimensions: { width: 60, depth: 60 }, props: [
    { id: "raptor", asset: "mount-raptor", x: 0, z: 0, rotation: 0, width: 1.5, depth: 2.5, collision: true },
  ] },
  people: { ann: { x: -1.5, z: 0 }, bob: { x: 1.5, z: 0 } },
}, async kit => {
  const press = (id: string) => kit.say(id, "vehicle-interact", { propId: "raptor" });
  await press("ann");
  assert.equal(kit.player("ann").vehicleId, "mount-raptor");
  await press("bob");
  assert.equal(kit.player("bob").vehicleId, "");
  await press("ann");
  assert.equal(kit.player("ann").vehiclePropId, "raptor");
  await press("bob");
  assert.equal(kit.player("bob").vehicleId, "mount-raptor");
  assert.equal(kit.player("ann").vehiclePropId, "");
}));

test("double-click travel triples accepted route speed and stops at the destination", () => withWalkRoom({ layout: { dimensions: { width: 80, depth: 80 } }, people: { ann: { x: -20, z: 0 } } }, async kit => {
  await kit.say("ann", "auto-move", { x: 20, z: 0 });
  const normal = kit.internals.autoRoutes.get("ann")!.speedMps!;
  await kit.say("ann", "auto-move-cancel");
  await kit.tick(.6);
  await kit.say("ann", "auto-move", { x: 20, z: 0, doubleClick: true });
  assert.equal(kit.internals.autoRoutes.get("ann")!.speedMps, normal * 3);
  await kit.walk("ann");
  assert.ok(Math.abs(kit.player("ann").x - 20) < .1);
  assert.equal(kit.internals.journeys.has("ann"), false);
  assert.equal(kit.player("ann").ridingHorse, false);
}));

test("legacy chair commands cannot mount or accelerate a player", () => withWalkRoom({ layout: { dimensions: { width: 60, depth: 60 } }, people: { ann: { x: -10, z: 0 } } }, async kit => {
  for (const payload of [{ seated: true }, { toggle: true }, { seated: false }]) {
    await kit.say("ann", "rollingChair", payload);
    assert.equal(kit.player("ann").rollingChair, false);
    assert.equal(kit.player("ann").ridingHorse, false);
  }
}));

test("accepted place routes ride at any distance while restroom travel stays on foot", () => {
  const player = new PlayerState();
  player.vehicleId = ""; player.x = 0; player.z = 0;
  const short = createJourneyRoute(player, [{ x: 1, z: 0 }], 4.2, { kind: "place", at: { x: 1, z: 0 } });
  assert.equal(player.ridingHorse, true);
  assert.equal(player.rollingChair, false);
  assert.equal(short.speedMps, travelSpeedMps(4.2, false, true));
  const restroom = createJourneyRoute(player, [{ x: 20, z: 0 }], 4.2, { kind: "restroom" });
  assert.equal(player.ridingHorse, false);
  assert.equal(restroom.speedMps, travelSpeedMps(4.2, false, false));
  player.vehicleId = "car";
  const car = createJourneyRoute(player, [{ x: 20, z: 0 }], 4.2, { kind: "place", at: { x: 20, z: 0 } });
  assert.equal(player.ridingHorse, false);
  assert.equal(car.speedMps, travelSpeedMps(4.2, true, false));
});

test("horse mounting waits for a real route and ends on arrival, cancellation or manual sprint", () => withWalkRoom({ layout: { dimensions: { width: 60, depth: 60 } }, people: { ann: { x: -10, z: 0 } } }, async kit => {
  const player = kit.player("ann");
  await kit.say("ann", "auto-move", { x: 200, z: 0 });
  assert.equal(player.ridingHorse, false);
  await kit.tick(.6);
  await kit.say("ann", "auto-move", { x: -8, z: 0 });
  assert.equal(player.ridingHorse, true);
  assert.equal(player.x, -10, "a route does not teleport the rider");
  await kit.walk("ann");
  assert.equal(player.ridingHorse, false);
  await kit.tick(.6);
  await kit.say("ann", "auto-move", { x: 10, z: 0 });
  assert.equal(player.ridingHorse, true);
  await kit.say("ann", "auto-move-cancel");
  assert.equal(player.ridingHorse, false);
  await kit.tick(.6);
  await kit.say("ann", "auto-move", { x: 10, z: 0 });
  await kit.say("ann", "input", { x: 1, z: 0, sprint: true });
  assert.equal(player.ridingHorse, false);
  assert.equal(kit.internals.journeys.has("ann"), false);
  const before = player.x;
  await kit.tick();
  const sprintStep = player.x - before;
  await kit.say("ann", "input", { x: 1, z: 0, sprint: false });
  const walkedFrom = player.x;
  await kit.tick();
  assert.ok(Math.abs(sprintStep / (player.x - walkedFrom) - 2) < 1e-8);
  await kit.say("ann", "input", { x: 1, z: 0, sprint: "yes" });
  assert.equal(kit.internals.movementInputs.get("ann")!.sprint, false);
}));
