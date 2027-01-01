import assert from "node:assert/strict";
import test from "node:test";
import { KENNEY_VEHICLE_IDS, roomPropDefinition, roomPropCollisionFootprint, generateGardenTown, generateResidentialVillage, readRoomLayout } from "./index.js";
import { isCreatureMount, isAircraftTransporter, isFlyingTransporter, isWheeledTransporter, transporterKind, TRANSPORTERS } from "./transporters.js";
import { createPropPlacementIndex, propPlacementIssue } from "./propPlacementRules.js";
import { VEHICLE_MODEL_LENGTH_M } from "./vehicleFootprints.js";
import { addMountStops } from "./mountStops.js";

test("40 transporters preserve the 20 mounts and add five cars, bikes, aircraft and animals", () => {
  assert.equal(new Set(KENNEY_VEHICLE_IDS).size, 40);
  assert.deepEqual(TRANSPORTERS.map(item => item.id), KENNEY_VEHICLE_IDS);
  assert.equal(isCreatureMount("car-sedan"), false);
  for (const { id, widthM } of TRANSPORTERS) {
    assert.equal(isCreatureMount(id), id.startsWith("mount-"));
    const prop = roomPropDefinition(id)!;
    assert.equal(prop.vehicleId, id);
    assert.equal(prop.collision, true);
    const footprint = roomPropCollisionFootprint({ asset: id, width: prop.width, depth: prop.depth, rotation: 0 });
    assert.equal(footprint.width, widthM);
    assert.equal(footprint.depth, VEHICLE_MODEL_LENGTH_M);
  }
  for (const prefix of ["car-", "bike-", "aircraft-"]) assert.equal(TRANSPORTERS.filter(t => t.id.startsWith(prefix)).length, 5);
  assert.equal(TRANSPORTERS.filter(t => t.id.startsWith("mount-")).length, 25);
  assert.equal(isCreatureMount("mount-zebra"), true);
  assert.equal(isCreatureMount("aircraft-propeller"), false);
  assert.equal(isWheeledTransporter("bike-street"), true);
  assert.equal(isWheeledTransporter("mount-zebra"), false);
  assert.equal(isAircraftTransporter("aircraft-airship"), true);
  assert.equal(isFlyingTransporter("mount-pegasus"), true);
  assert.equal(isFlyingTransporter("mount-giraffe"), false);
  assert.equal(transporterKind("user-supplied-unknown"), undefined);
});

test("Town and Village persist distinct roadside pickups without covering doors, furniture or water", () => {
  for (const generate of [generateResidentialVillage, generateGardenTown]) {
    for (const [teamCount, peoplePerTeam, seed] of [[1, 1, 1], [2, 10, 7], [10, 15, 3], [20, 30, 12]] as const) {
      const { layout } = generate({ teamCount, peoplePerTeam, seed });
      const saved = readRoomLayout({ layout });
      const mounts = saved.props.filter(p => roomPropDefinition(p.asset)?.vehicleId);
      const label = generate.name + " " + teamCount + " teams, " + mounts.length + " mounts";
      assert.ok(mounts.length >= 7 && mounts.length <= 20, label);
      assert.equal(new Set(mounts.map(p => p.asset)).size, mounts.length);
      assert.ok(mounts.some(p => p.asset === "mount-horse") && mounts.some(p => p.asset === "mount-raptor"));
      const index = createPropPlacementIndex(saved);
      for (const p of mounts) {
        assert.ok(KENNEY_VEHICLE_IDS.includes(p.asset as typeof KENNEY_VEHICLE_IDS[number]));
        assert.equal(propPlacementIssue(p, saved, index), null, label + p.id);
        assert.ok(!saved.floors?.some(f => f.look === "water" && Math.abs(p.x - f.x) < f.width / 2 + 1.2 && Math.abs(p.z - f.z) < f.depth / 2 + 1.2), p.id);
        assert.ok(mounts.every(other => p === other || Math.hypot(other.x - p.x, other.z - p.z) >= 8));
      }
      for (const prefix of ["car-", "bike-", "aircraft-"]) assert.ok(mounts.some(p => p.asset.startsWith(prefix)), label + " missing " + prefix);
    }
  }
});

test("new pickup plans add thirty percent and cover open ground beyond the central road", () => {
  for (const teams of [1, 2, 10, 20, 40]) {
    const layout = readRoomLayout({ layout: {
      dimensions: { width: 100, depth: 100 }, ground: { look: "grass", color: "#82ad65" },
      spawnPoint: { x: 0, z: 0 },
      floors: [{ id: "ground-road", x: 0, z: 0, width: 4, depth: 88, look: "concrete" }],
    } });
    addMountStops(layout, 7, teams);
    const oldCount = Math.min(15, 5 + Math.floor(teams / 2));
    assert.equal(layout.props.length, Math.ceil(oldCount * 1.3), teams + " teams");
    const xs = layout.props.map(p => p.x), zs = layout.props.map(p => p.z);
    assert.ok(Math.max(...xs) - Math.min(...xs) >= 70, "east and west outskirts have pickups");
    assert.ok(Math.max(...zs) - Math.min(...zs) >= 70, "north and south outskirts have pickups");
    const quadrants = new Set(layout.props.map(p => `${Math.sign(p.x)},${Math.sign(p.z)}`));
    for (const x of [-1, 1]) for (const z of [-1, 1]) assert.ok(quadrants.has(`${x},${z}`));
    const copy = readRoomLayout({ layout: { ...layout, props: [] } });
    addMountStops(copy, 7, teams);
    assert.deepEqual(copy.props, layout.props, "saved creation seed reproduces all drop positions");
  }
});
