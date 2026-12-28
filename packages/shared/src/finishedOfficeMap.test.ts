import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import {
  campusWorldFromConfig, finishOfficeMap, ROOM_PROP_CATALOG, roomPropSeatAnchors, roomPropSeatReference,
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
  assert.equal(finished.proximityRadius, world.proximityRadius);
  assert.equal(finished.voiceFullVolumeRadius, world.voiceFullVolumeRadius);
  const anchor = roomPropSeatAnchors(config.layout.props[0]!, chair)[0]!;
  assert.deepEqual(finished.seats[0], { id: roomPropSeatReference("chair", anchor.index), x: anchor.x, z: anchor.z, rotation: anchor.facingRad });
  assert.equal(finished.propsVersion, 9);
  assert.equal(finished.desksVersion, 3);
  assert.equal(finished.map.desksVersion, 10);
  assert.equal(finished.map.config, config);
  assert.doesNotThrow(() => JSON.stringify(finished));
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
