import assert from "node:assert/strict";
import test from "node:test";
import { addMountStops } from "./mountStops.js";
import { readRoomLayout } from "./roomLayout.js";
import { readFile } from "node:fs/promises";
import {
  campusWorldFromConfig, finishOfficeMap, ROOM_PROP_CATALOG, roomPropSeatAnchors, roomPropSeatReference,
  roomPropCollisionFootprint, roomPropCollisionClearanceRadius, isRoomPropBed,
} from "./index.js";

const officeId = "12345678-1234-1234-1234-123456789abc";
const versions = { configVersion: 7, propsVersion: 9, desksVersion: 3, layoutKind: "original" as const };

test("finished map resolves catalogue, door, wall and ghost geometry with the reference functions", () => {
  const chair = ROOM_PROP_CATALOG.find(prop => prop.interaction === "sit")!;
  const config = { version: 1, layout: {
    version: 1, dimensions: { width: 60, depth: 60 },
    walls: [{ id: "east", axis: "vertical", x: 3, z: 0, length: 8, thickness: 0.3, height: 2.4 }],
    doors: [{ id: "door", wallId: "east", offset: 0, width: 2, height: 2 }],
    props: [{ id: "chair", asset: chair.asset, x: 5, z: 6, width: 1, depth: 1, rotation: 0.5, collision: true }],
    zones: [{ id: "voice", kind: "meeting", name: "Meeting", x: 12, z: 0, width: 6, depth: 6, color: "#ffffff" },
      { id: "label", kind: "restroom", name: "Label", x: -12, z: 0, width: 6, depth: 6, color: "#ffffff" }],
  } };
  const finished = finishOfficeMap(officeId, config, versions);
  const world = campusWorldFromConfig(config);
  assert.deepEqual(finished.blockers, [...world.walls, ...world.obstacles]);
  assert.deepEqual(finished.ghostBlockers, world.walls);
  assert.deepEqual(finished.spawnPoints, world.spawnPoints);
  assert.deepEqual(finished.zones.map(zone => zone.id), ["voice"]);
  assert.deepEqual(finished.recoveryZones.filter(zone => zone.kind === "restroom").map(zone => zone.id), ["label"]);
  assert.deepEqual(finished.indoorVoiceAreas, [{ id: -1, left: -15, right: -9, top: -3, bottom: 3 }]);
  assert.equal(finished.proximityRadius, world.proximityRadius);
  assert.equal(finished.voiceFullVolumeRadius, world.voiceFullVolumeRadius);
  const anchor = roomPropSeatAnchors(config.layout.props[0]!, chair)[0]!;
  assert.equal(finished.seats[0]?.id, roomPropSeatReference("chair", anchor.index));
  assert.equal(finished.seats[0]?.x, anchor.x);
  assert.equal(finished.seats[0]?.z, anchor.z);
  assert.equal(finished.seats[0]?.facing, anchor.facingRad);
  assert.deepEqual(finished.seats[0], {
    id: roomPropSeatReference("chair", anchor.index), propId: "chair", x: anchor.x, z: anchor.z,
    facing: anchor.facingRad, rotation: .5, propX: 5, propZ: 6, width: 1, depth: 1,
    localX: anchor.localX, localZ: anchor.localZ, bed: isRoomPropBed(chair.asset),
    collisionWidth: roomPropCollisionFootprint({ ...config.layout.props[0]!, rotation: 0 }).width,
    collisionDepth: roomPropCollisionFootprint({ ...config.layout.props[0]!, rotation: 0 }).depth,
    clearanceM: roomPropCollisionClearanceRadius(config.layout.props[0]!),
  });
  assert.equal(finished.propsVersion, 9);
  assert.equal(finished.desksVersion, 3);
  assert.equal(finished.map.desksVersion, 10);
  assert.equal(finished.map.config, config);
  assert.doesNotThrow(() => JSON.stringify(finished));
});

test("finished maps resolve movable vehicle dimensions outside immutable collision", () => {
  const vehicle = ROOM_PROP_CATALOG.find(prop => prop.vehicleId === "mount-horse")!;
  const config = { layout: { dimensions: { width: 60, depth: 60 }, props: [
    { id: "horse", asset: vehicle.asset, x: 5, z: 6, width: 4, depth: 5, rotation: 0.7, collision: true },
  ] } };
  const finished = finishOfficeMap(officeId, config, versions);
  assert.equal(finished.version, 2);
  assert.equal(finished.vehicleInteractionReachM, 3.6);
  assert.equal(finished.seatOfferReachM, 1.5);
  assert.equal(finished.vehicles[0]?.vehicleId, vehicle.vehicleId);
  assert.equal(finished.vehicles[0]?.width, vehicle.collisionWidth);
  assert.equal(finished.vehicles[0]?.depth, vehicle.collisionDepth);
  assert.equal(finished.blockers.some(blocker => blocker.vehiclePropId === "horse"), false);
  assert.equal(finished.vehicles[0]?.rotation, 0.7);
  assert.equal(finished.vehicles[0]?.drivable, true);
  assert.equal(finished.vehicles[0]?.collision, true);
});

test("generated mount stops export the placed mount and its rotation exactly once", () => {
  const layout = readRoomLayout({ layout: {
    dimensions: { width: 60, depth: 60 }, spawnPoint: { x: 0, z: 0 },
    floors: [{ id: "ground-road", x: 0, z: 10, width: 50, depth: 5, look: "concrete" }],
  } });
  addMountStops(layout, 7, 2);
  const finished = finishOfficeMap(officeId, { layout }, versions);
  assert.ok(layout.props.length > 0);
  assert.equal(finished.vehicles.length, layout.props.length);
  for (const stop of layout.props) {
    const mount = finished.vehicles.find(v => v.id === stop.id);
    assert.ok(mount?.drivable && mount.collision);
    assert.equal(mount.vehicleId, stop.asset);
    assert.equal(mount.rotation, Math.PI / 2);
    assert.equal(finished.blockers.some(b => b.vehiclePropId === stop.id), false);
  }
});

test("legacy vehicles remain blockers while only current transporters can be entered", () => {
  const config = { layout: { dimensions: { width: 60, depth: 60 }, props: [
    { id: "old", asset: "car-sedan", x: 5, z: 6, width: 2, depth: 3, rotation: 0, collision: true },
    { id: "raised", asset: "mount-horse", x: 8, z: 6, width: 2, depth: 3, rotation: 0, collision: true, elevation: 1 },
  ] } };
  const finished = finishOfficeMap(officeId, config, versions);
  assert.equal(finished.vehicles[0]?.drivable, false);
  assert.equal(finished.vehicles[0]?.collision, true);
  assert.equal(finished.vehicles[1]?.drivable, true);
  assert.equal(finished.vehicles[1]?.collision, false);
  assert.equal(finished.blockers.some(blocker => Boolean(blocker.vehiclePropId)), false);
});

test("a furniture revision changes finished collision independently of map version", () => {
  const prop = ROOM_PROP_CATALOG.find(item => item.interaction !== "sit")!;
  const config = (x: number) => ({ layout: { dimensions: { width: 60, depth: 60 }, props: [
    { id: "block", asset: prop.asset, x, z: 4, width: 1, depth: 1, rotation: 0, collision: true },
  ] } });
  const before = finishOfficeMap(officeId, config(5), versions);
  const after = finishOfficeMap(officeId, config(8), { ...versions, propsVersion: 10 });
  assert.equal(before.configVersion, after.configVersion);
  assert.notDeepEqual(before.blockers, after.blockers);
  assert.notEqual(before.propsVersion, after.propsVersion);
});

test("the Rust finished-map fixture is produced by the current TypeScript reference", async () => {
  const fixture = JSON.parse(await readFile(new URL("../../../rust/office-server/tests/finished-map.json", import.meta.url), "utf8"));
  assert.deepEqual(finishOfficeMap(fixture.officeId, fixture.map.config, {
    configVersion: fixture.configVersion, propsVersion: fixture.propsVersion,
    desksVersion: fixture.desksVersion, layoutKind: fixture.layoutKind,
  }), fixture);
});
