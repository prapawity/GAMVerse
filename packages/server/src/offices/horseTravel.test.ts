import assert from "node:assert/strict";
import test from "node:test";
import { PlayerState, travelSpeedMps } from "@gammyverse/shared";
import { createJourneyRoute } from "./journeyRoute.js";
import { withWalkRoom } from "./walkRoomKit.js";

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
  assert.ok(Math.abs(sprintStep / (player.x - walkedFrom) - 1.5) < 1e-8);
  await kit.say("ann", "input", { x: 1, z: 0, sprint: "yes" });
  assert.equal(kit.internals.movementInputs.get("ann")!.sprint, false);
}));
