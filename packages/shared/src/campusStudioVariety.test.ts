import assert from "node:assert/strict";
import test from "node:test";
import { createCampusOfficeDraft } from "./campusFurnishing.js";
import { ROOM_PROP_CATALOG, roomPropCollisionFootprint, roomPropPlacementSupport, type RoomLayoutProp } from "./roomLayout.js";
import { refurnishCampusStudios } from "./campusFurnishingPlacement.js";
import { studioOrdinals, studioVariant, STUDIO_FURNITURE_POOLS, STUDIO_SHOWCASE_FLOOR_POOL, STUDIO_SHOWCASE_SHELF_POOL, STUDIO_VARIANT_COUNT, studioShowcase } from "./campusStudioVariety.js";
import { campusPrivateRoomPlacements } from "./campusPrivateRoomTemplate.js";
import { MEETING_SHOWCASE_POOL } from "./campusMeetingShowcase.js";
import { OUTDOOR_SHOWCASE_POOL } from "./campusOutdoorShowcase.js";

const OFFICES = [
  { totalPeople: 150, peoplePerTeam: 15, teamCount: 10, seed: 3 },
  { totalPeople: 235, peoplePerTeam: 5, teamCount: 47, seed: 4 },
];

const signature = (props: readonly RoomLayoutProp[], origin: { x: number; z: number }) => props
  .map((prop) => `${prop.asset}@${(prop.x - origin.x).toFixed(2)},${(prop.z - origin.z).toFixed(2)},${prop.rotation.toFixed(2)},${(prop.elevation ?? 0).toFixed(2)}`)
  .sort().join("|");

for (const office of OFFICES) {
  test(`no two desk studios are furnished alike (${office.totalPeople} people, ${office.teamCount} teams)`, () => {
    const { layout } = createCampusOfficeDraft(office, "furnished");
    const studios = layout.zones.filter((zone) => zone.kind === "private");
    assert.ok(studios.length >= office.totalPeople * 0.9, `${studios.length} studios`);
    const seen = new Map<string, string>();
    for (const zone of studios) {
      const props = layout.props.filter((prop) => prop.id.startsWith(`${zone.id}-starter-`));
      const key = signature(props, zone);
      assert.equal(seen.get(key), undefined, `${zone.id} is furnished exactly like ${seen.get(key)}`);
      seen.set(key, zone.id);
      // Every studio is decorated: decor resting on its bookcase (when it has one) and an accent against a wall.
      assert.ok(props.some((prop) => prop.id.endsWith("-starter-accent")), `${zone.id} has a wall accent`);
      // Standing pieces never overlap (rugs and wall art are exempt by design).
      const standing = props.filter((prop) => prop.collision && !prop.elevation);
      for (const [index, first] of standing.entries()) for (const second of standing.slice(index + 1)) {
        const a = roomPropCollisionFootprint(first), b = roomPropCollisionFootprint(second);
        assert.ok(Math.abs(first.x - second.x) >= (a.width + b.width) / 2 - 1e-6 || Math.abs(first.z - second.z) >= (a.depth + b.depth) / 2 - 1e-6, `${first.id} clears ${second.id}`);
      }
      const decor = props.find((prop) => prop.id.endsWith("-starter-shelf-decor"));
      if (decor) {
        const support = roomPropPlacementSupport(props.filter((prop) => prop.id !== decor.id), decor.asset, decor.x, decor.z, decor.rotation);
        assert.equal(support?.prop.id, `${zone.id}-starter-storage`, `${zone.id} decor stands on its bookcase`);
      }
    }
  });
}

test("variant ordinals enumerate distinct combinations in natural studio order", () => {
  const keys = new Set(Array.from({ length: STUDIO_VARIANT_COUNT }, (_, ordinal) => JSON.stringify(studioVariant(ordinal))));
  assert.equal(keys.size, STUDIO_VARIANT_COUNT);
  assert.ok(STUDIO_VARIANT_COUNT >= 512, `${STUDIO_VARIANT_COUNT} combinations cover the largest office`);
  const zone = (id: string) => ({ id, kind: "private" as const, name: id, x: 0, z: 0, width: 6, depth: 6, color: "#fff" });
  const ordinals = studioOrdinals([zone("team-10-office-1"), zone("team-1-office-2"), zone("team-1-office-10"), zone("team-1-office-1"), zone("team-2-office-1")]);
  assert.deepEqual(["team-1-office-1", "team-1-office-2", "team-1-office-10", "team-2-office-1", "team-10-office-1"].map((id) => ordinals.get(id)), [0, 1, 2, 3, 4]);
});

test("refurnishing an office clears every studio and furnishes it uniquely, keeping everything outside", () => {
  const { layout } = createCampusOfficeDraft({ totalPeople: 10, peoplePerTeam: 5, teamCount: 2, seed: 2 }, "furnished");
  const studio = layout.zones.find((zone) => zone.kind === "private")!;
  const outside = layout.props.find((prop) => !layout.zones.some((zone) => zone.kind === "private" && Math.abs(prop.x - zone.x) < zone.width / 2 && Math.abs(prop.z - zone.z) < zone.depth / 2))!;
  const clutter: RoomLayoutProp = { id: "old-user-prop", asset: "kit:books", x: studio.x + 0.4, z: studio.z + 0.4, width: 0.3, depth: 0.2, rotation: 0, collision: false };
  const refurnished = refurnishCampusStudios(layout, [...layout.props, clutter]);
  assert.equal(refurnished.some((prop) => prop.id === "old-user-prop"), false, "old studio props are cleared");
  assert.ok(refurnished.some((prop) => prop.id === outside.id), "props outside the studios stay");
  assert.ok(refurnished.some((prop) => prop.id === `${studio.id}-starter-accent`), "studios get the new decor");
  // Running it again changes nothing: the result is a function of the layout alone.
  assert.deepEqual(refurnishCampusStudios(layout, refurnished), refurnished);
});

test("studios differ in their big furniture, not only their decor", () => {
  for (const pool of Object.values(STUDIO_FURNITURE_POOLS))
    for (const asset of pool) assert.ok(ROOM_PROP_CATALOG.some((item) => item.asset === asset), `${asset} is in the catalog`);
  const zone = { id: "studio", name: "Studio", kind: "private", x: 0, z: 0, width: 6, depth: 6, color: "#fff" } as const;
  const studios = Array.from({ length: 12 }, (_, ordinal) => campusPrivateRoomPlacements(zone, ordinal));
  for (const slot of ["bed", "desk", "chair", "fridge", "storage"] as const) {
    const used = new Set(studios.map((placements) => placements.find((item) => item.key === slot)!.asset));
    assert.ok(used.size === STUDIO_FURNITURE_POOLS[slot].length, `${slot}: ${[...used].join(", ")}`);
  }
});

test("every studio's desk and chair face each other, with the chair on the desk's open side", () => {
  const zone = { id: "studio", name: "Studio", kind: "private", x: 0, z: 0, width: 6, depth: 6, color: "#fff" } as const;
  for (let ordinal = 0; ordinal < 24; ordinal++) {
    const placements = campusPrivateRoomPlacements(zone, ordinal);
    const desk = placements.find((item) => item.key === "desk")!, chair = placements.find((item) => item.key === "chair")!;
    // Desk models put the sitter at +z and chairs face -z, so both share one rotation and the chair sits on the desk's +z side.
    assert.equal(desk.rotationRad ?? 0, chair.rotationRad ?? 0, `studio ${ordinal}`);
    assert.equal(Math.sign(chair.zM - desk.zM), Math.cos(desk.rotationRad ?? 0) > 0 ? 1 : -1, `studio ${ordinal}`);
    // The bookcase stands against the +z wall, so its front must face -z, into the room.
    const storage = placements.find((item) => item.key === "storage")!;
    assert.ok(Math.cos(storage.rotationRad ?? 0) < 0, `studio ${ordinal} bookcase faces the wall`);
  }
});

test("the ship prop rotation shows a run of different props per office and, across offices, every one of them", () => {
  const office = { totalPeople: 150, peoplePerTeam: 15, teamCount: 10, seed: 3 };
  const { layout } = createCampusOfficeDraft(office, "furnished");
  const placed = new Set(layout.props.map((prop) => prop.asset));
  const floorUsed = STUDIO_SHOWCASE_FLOOR_POOL.filter((asset) => placed.has(asset)).length;
  assert.ok(floorUsed >= 100, `${floorUsed} different ship floor props in one 150-studio office`);
  // Offsets a studio-count apart cover the whole pool.
  const covered = new Set<string>();
  for (let start = 0; start < STUDIO_SHOWCASE_FLOOR_POOL.length; start += 150)
    for (let ordinal = 0; ordinal < 150; ordinal++) covered.add(studioShowcase(ordinal, start).floor);
  assert.equal(covered.size, STUDIO_SHOWCASE_FLOOR_POOL.length);
  assert.ok(STUDIO_SHOWCASE_SHELF_POOL.length > 0 && STUDIO_SHOWCASE_SHELF_POOL.length <= 150, "one office shows every shelf piece");
});

test("team meeting rooms show mid-size ship props from the rotation, clear of their furniture", () => {
  const { layout } = createCampusOfficeDraft({ totalPeople: 150, peoplePerTeam: 15, teamCount: 10, seed: 3 }, "furnished");
  const showcase = layout.props.filter((prop) => /^meeting-(north|south)-.*-starter-showcase-/.test(prop.id));
  assert.ok(showcase.length >= 40, `${showcase.length} showcase pieces in 12 meeting rooms`);
  assert.ok(showcase.every((prop) => MEETING_SHOWCASE_POOL.includes(prop.asset)));
  assert.equal(new Set(showcase.map((prop) => prop.asset)).size, showcase.length, "no piece repeats within one office");
});

test("every ship prop has a destination in the rotation: studio floor or shelf, meeting room, or roadside", () => {
  const pools = new Set([...STUDIO_SHOWCASE_FLOOR_POOL, ...STUDIO_SHOWCASE_SHELF_POOL, ...MEETING_SHOWCASE_POOL, ...OUTDOOR_SHOWCASE_POOL]);
  const missing = ROOM_PROP_CATALOG.filter((item) => item.asset.startsWith("ship-") && !pools.has(item.asset)).map((item) => item.asset);
  // These need a table wider than a studio shelf to stand on, and no verge or room slot offers one yet.
  assert.deepEqual(missing, ["ship-monitor-wall", "ship-stage-speaker", "ship-pc-monitor"].filter((asset) => missing.includes(asset)));
  assert.ok(missing.length <= 3, missing.join(", "));
});

test("the roadside pool only holds pieces that can stand on the ground (the server rejects an unsupported monitor)", () => {
  const needsSupport = ROOM_PROP_CATALOG.filter((item) => OUTDOOR_SHOWCASE_POOL.includes(item.asset) && item.placementClass === "small" && !item.allowFloorPlacement);
  assert.deepEqual(needsSupport.map((item) => item.asset), []);
});
