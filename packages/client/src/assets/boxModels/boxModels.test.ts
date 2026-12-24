import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { ROOM_PROP_CATALOG } from "@gammyverse/shared";
import { boxModelFor, createBoxModelObject } from "./boxModels.ts";

const MODEL_ASSETS = ["vx-desk-computer-oak", "vx-chair-compact-fabric-navy", "vx-bed-single-teal", "vx-sofa-two-teal", "vx-meeting-table-eight-oak", "car-sedan", "vehicle-truck"];
// Vehicles are scaled to the drive size (about 2.2 m long), so they sit beside 1.5 m avatars like karts, not cars.
const VEHICLE_SIZE_M = { "car-sedan": [1.2, 2.45], "vehicle-truck": [1.5, 2.8] } as Record<string, [number, number]>;

test("box models stand on the floor at real size inside their catalog footprint", () => {
  for (const asset of MODEL_ASSETS) {
    const id = boxModelFor(asset);
    assert.ok(id, `${asset} has a box model`);
    const bounds = new THREE.Box3().setFromObject(createBoxModelObject(id!));
    const size = bounds.getSize(new THREE.Vector3());
    // Hover vehicles float a hand's width above the deck; furniture stands on it.
    assert.ok(Math.abs(bounds.min.y) < (VEHICLE_SIZE_M[asset] ? 0.05 : 1e-6), `${asset} stands on y = 0`);
    const catalog = ROOM_PROP_CATALOG.find((item) => item.asset === asset)!;
    const [width, depth] = VEHICLE_SIZE_M[asset] ?? [catalog.width, catalog.depth];
    assert.ok(size.x <= width + 0.1 && size.z <= depth + 0.1, `${asset} ${size.x.toFixed(2)} × ${size.z.toFixed(2)} fits ${width} × ${depth}`);
  }
});

test("models share one geometry per id", () => {
  const id = boxModelFor("vx-chair-compact-wood-oak")!;
  const first = createBoxModelObject(id).children[0] as THREE.Mesh;
  const second = createBoxModelObject(id).children[0] as THREE.Mesh;
  assert.equal(first.geometry, second.geometry);
});

test("every prop the furnished room templates place inside rooms has a box model or procedural geometry", async () => {
  const { createCampusOfficeDraft, roomPropDefinition } = await import("@gammyverse/shared");
  const { layout } = createCampusOfficeDraft({ totalPeople: 60, peoplePerTeam: 6, teamCount: 10, seed: 3 }, "furnished");
  const inRooms = layout.props.filter((prop) => layout.zones.some((zone) => Math.abs(prop.x - zone.x) < zone.width / 2 && Math.abs(prop.z - zone.z) < zone.depth / 2));
  const missing = [...new Set(inRooms.filter((prop) => !boxModelFor(prop.asset) && !roomPropDefinition(prop.asset)?.geometry).map((prop) => prop.asset))];
  assert.deepEqual(missing, []);
});

test("FPS blasters have six distinct silhouettes and all variants render", async () => {
  const { KENNEY_BLASTER_IDS } = await import("@gammyverse/shared");
  const { blasterBoxes } = await import("./blasterBoxModels");
  const silhouettes = Array.from({ length: 6 }, (_, family) => JSON.stringify(blasterBoxes(family * 3).map(box => box.slice(0, 6))));
  assert.equal(new Set(silhouettes).size, 6);
  for (const id of KENNEY_BLASTER_IDS) {
    const model = boxModelFor(id);
    assert.ok(model, id);
    assert.ok(createBoxModelObject(model).children.length > 0, id);
  }
});

test("all twenty additional weapons have distinct selectable models", async () => {
  const { WEAPON_PRESETS, KENNEY_BLASTER_IDS } = await import("@gammyverse/shared");
  const { artGridOf } = await import("./boxModels");
  assert.equal(WEAPON_PRESETS.length, 20);
  const appearances = new Set<string>();
  for (const weapon of WEAPON_PRESETS) {
    assert.ok((KENNEY_BLASTER_IDS as readonly string[]).includes(weapon.id), weapon.id);
    const grid = artGridOf(weapon.id);
    assert.ok(grid.cells.some(Boolean), weapon.id);
    appearances.add(`${grid.nx},${grid.ny},${grid.nz}:${grid.cells.join()}`);
  }
  assert.equal(appearances.size, WEAPON_PRESETS.length);
});
