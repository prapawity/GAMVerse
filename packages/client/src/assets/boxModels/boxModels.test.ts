import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { ROOM_PROP_CATALOG } from "@gammyverse/shared";
import { boxModelFor, createBoxModelObject } from "./boxModels.ts";

const MODEL_ASSETS = ["external-pixel-modern-office-pixel-modern-office-desk-l-shaped-e63b68bc", "kit:chairdesk", "kit:chair", "kit:bedsingle", "kit:loungesofa", "table", "car-sedan", "vehicle-truck"];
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
  const id = boxModelFor("kit:chair")!;
  const first = createBoxModelObject(id).children[0] as THREE.Mesh;
  const second = createBoxModelObject(id).children[0] as THREE.Mesh;
  assert.equal(first.geometry, second.geometry);
});

test("every ship prop builds a box model on the floor inside its footprint", async () => {
  const { SHIP_PROPS } = await import("@gammyverse/shared");
  for (const prop of SHIP_PROPS) {
    const id = boxModelFor(prop.asset);
    assert.ok(id, `${prop.asset} has a box model`);
    const bounds = new THREE.Box3().setFromObject(createBoxModelObject(id!));
    const size = bounds.getSize(new THREE.Vector3());
    assert.ok(bounds.min.y > -1e-6, `${prop.asset} does not sink below the floor`);
    assert.ok(size.x <= prop.widthM + 0.05 && size.z <= prop.depthM + 0.05, `${prop.asset} ${size.x.toFixed(2)} × ${size.z.toFixed(2)} fits ${prop.widthM} × ${prop.depthM}`);
  }
});

test("every prop the furnished room templates place inside rooms has a box model", async () => {
  const { createCampusOfficeDraft } = await import("@gammyverse/shared");
  const { layout } = createCampusOfficeDraft({ totalPeople: 60, peoplePerTeam: 6, teamCount: 10, seed: 3 }, "furnished");
  const inRooms = layout.props.filter((prop) => layout.zones.some((zone) => Math.abs(prop.x - zone.x) < zone.width / 2 && Math.abs(prop.z - zone.z) < zone.depth / 2));
  const missing = [...new Set(inRooms.filter((prop) => !boxModelFor(prop.asset)).map((prop) => prop.asset))];
  assert.deepEqual(missing, []);
});

test("ship box models wear the colours of Codex's pixel sprite", async () => {
  const { boxModelBoxes } = await import("./boxModels.ts");
  const palettes = (await import("./shipPalettes.generated.json", { with: { type: "json" } })).default as Record<string, string[]>;
  const colours = new Set(boxModelBoxes("ship-nightstand")!.map((box) => box[6]));
  assert.ok(palettes["ship-nightstand"]!.some((colour) => colours.has(colour)));
});

test("only flat-fronted ship kinds wear the projected sprite; seats keep plain colours", async () => {
  const { boxModelWearsSprite } = await import("./boxModels.ts");
  assert.equal(boxModelWearsSprite("ship-armchair"), false);
  assert.equal(boxModelWearsSprite("ship-bunk-bed"), false);
  assert.equal(boxModelWearsSprite("ship-bank-desk"), false, "desk sprites include a chair");
  assert.equal(boxModelWearsSprite("ship-display-fridge"), true);
});
