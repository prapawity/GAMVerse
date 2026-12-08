import assert from "node:assert/strict";
import test from "node:test";
import { KENNEY_VEHICLE_IDS, roomPropDefinition, roomPropCollisionFootprint } from "./index.js";
import { TRANSPORTERS } from "./transporters.js";
import { VEHICLE_MODEL_LENGTH_M } from "./vehicleFootprints.js";

const AERIAL_TRANSPORTERS = [
  ["transport-airplane", 1.8],
  ["transport-helicopter", 1.8],
  ["transport-shuttle", 1.4],
  ["transport-starfighter", 1.7],
  ["transport-airship", 1.4],
] as const;

test("all transporter catalog ids are accepted by the room vehicle allowlist", () => {
  assert.deepEqual(TRANSPORTERS.map(item => item.id).sort(), [...KENNEY_VEHICLE_IDS].sort());
});

test("aerial transporter appearances retain shared ground collision and catalog entries", () => {
  for (const [id, widthM] of AERIAL_TRANSPORTERS) {
    assert.ok((KENNEY_VEHICLE_IDS as readonly string[]).includes(id), `${id} is drivable`);
    const transporter = TRANSPORTERS.find(item => item.id === id);
    assert.ok(transporter, id);
    assert.equal(transporter.widthM, widthM, id);
    const prop = roomPropDefinition(id);
    assert.ok(prop, `${id} is available in the editor`);
    assert.equal(prop.vehicleId, id);
    assert.equal(prop.collision, true);
    const footprint = roomPropCollisionFootprint({ asset: id, width: prop.width, depth: prop.depth, rotation: 0 });
    assert.equal(footprint.width, widthM, `${id} keeps its ground width`);
    assert.equal(footprint.depth, VEHICLE_MODEL_LENGTH_M, `${id} keeps its ground length`);
  }
});
