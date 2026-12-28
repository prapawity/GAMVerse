import assert from "node:assert/strict";
import test from "node:test";
import { KENNEY_VEHICLE_IDS, roomPropDefinition, roomPropCollisionFootprint, generateGardenTown, generateResidentialVillage, readRoomLayout } from "./index.js";
import { isCreatureMount, TRANSPORTERS } from "./transporters.js";
import { createPropPlacementIndex, propPlacementIssue } from "./propPlacementRules.js";
import { VEHICLE_MODEL_LENGTH_M } from "./vehicleFootprints.js";

test("exactly 20 creatures can be mounted and use their catalog ground widths", () => {
  assert.equal(new Set(KENNEY_VEHICLE_IDS).size, 20);
  assert.deepEqual(TRANSPORTERS.map(item => item.id), KENNEY_VEHICLE_IDS);
  assert.equal(isCreatureMount("car-sedan"), false);
  for (const { id, widthM } of TRANSPORTERS) {
    assert.ok(isCreatureMount(id));
    const prop = roomPropDefinition(id)!;
    assert.equal(prop.vehicleId, id);
    assert.equal(prop.collision, true);
    const footprint = roomPropCollisionFootprint({ asset: id, width: prop.width, depth: prop.depth, rotation: 0 });
    assert.equal(footprint.width, widthM);
    assert.equal(footprint.depth, VEHICLE_MODEL_LENGTH_M);
  }
});

test("Town and Village persist distinct roadside pickups without covering doors, furniture or water", () => {
  for (const generate of [generateResidentialVillage, generateGardenTown]) {
    for (const [teamCount, peoplePerTeam, seed] of [[1, 1, 1], [2, 10, 7], [10, 15, 3], [20, 30, 12]] as const) {
      const { layout } = generate({ teamCount, peoplePerTeam, seed });
      const saved = readRoomLayout({ layout });
      const mounts = saved.props.filter(p => roomPropDefinition(p.asset)?.vehicleId);
      const label = generate.name + " " + teamCount + " teams, " + mounts.length + " mounts";
      assert.ok(mounts.length >= 5 && mounts.length <= 15, label);
      assert.equal(new Set(mounts.map(p => p.asset)).size, mounts.length);
      assert.ok(mounts.some(p => p.asset === "mount-horse") && mounts.some(p => p.asset === "mount-raptor"));
      const index = createPropPlacementIndex(saved);
      for (const p of mounts) {
        assert.ok(isCreatureMount(p.asset));
        assert.equal(propPlacementIssue(p, saved, index), null, label + p.id);
        assert.ok(!saved.floors?.some(f => f.look === "water" && Math.abs(p.x - f.x) < f.width / 2 + 1.2 && Math.abs(p.z - f.z) < f.depth / 2 + 1.2), p.id);
        assert.ok(mounts.every(other => p === other || Math.hypot(other.x - p.x, other.z - p.z) >= 8));
      }
    }
  }
});
