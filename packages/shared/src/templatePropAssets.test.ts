import assert from "node:assert/strict";
import test from "node:test";
import { ROOM_PROP_CATALOG, roomPropDefinition } from "./roomLayout.js";
import { PROP_SETS } from "./propSets.js";
import { TRANSPORTERS, LEGACY_TRANSPORTERS } from "./transporters.js";
import { isTemplatePropAsset } from "./templatePropAssets.js";
import { generateGardenTown } from "./town/generateGardenTown.js";
import { generateResidentialVillage } from "./village/generateResidentialVillage.js";
import { createCampusOfficeDraft } from "./campusFurnishing.js";
import { addTemplateSports, TEMPLATE_SPORT_ASSETS } from "./templateSports.js";
import { readRoomLayout, type RoomLayout, type RoomLayoutProp } from "./roomLayout.js";
import { reachableFromSpawn } from "./village/villageRules.js";
import { propPlacementIssue } from "./propPlacementRules.js";

const sportsBounds = (prop: RoomLayoutProp) => {
  const c = Math.abs(Math.cos(prop.rotation)), s = Math.abs(Math.sin(prop.rotation));
  return { left: prop.x - (prop.width * c + prop.depth * s) / 2, right: prop.x + (prop.width * c + prop.depth * s) / 2,
    top: prop.z - (prop.width * s + prop.depth * c) / 2, bottom: prop.z + (prop.width * s + prop.depth * c) / 2 };
};

test("template sports fit all new-map families without covering original props, paths or rooms", () => {
  for (const teamCount of [1, 10, 20, 40]) {
    const peoplePerTeam = teamCount === 40 ? 25 : 15;
    const inputs = { teamCount, peoplePerTeam, totalPeople: teamCount * peoplePerTeam, seed: 7 };
    const layouts = [generateGardenTown(inputs).layout, generateResidentialVillage(inputs).layout];
    if (teamCount <= 10) layouts.push(createCampusOfficeDraft(inputs, "empty").layout);
    for (const original of layouts) {
      const before = JSON.stringify(original), result = addTemplateSports(original);
      assert.equal(JSON.stringify(original), before, "input stays untouched");
      assert.equal(result.props.length, original.props.length + TEMPLATE_SPORT_ASSETS.length);
      assert.ok(result.dimensions!.width <= 1000 && result.dimensions!.depth <= 1000);
      const added = result.props.slice(original.props.length);
      const paths = result.floors!.filter(f => f.id.startsWith("template-sports-") && f.look === "slabs");
      assert.equal(paths.length, 2);
      const reachable = reachableFromSpawn(result);
      for (const prop of added) {
        const a = sportsBounds(prop);
        assert.ok(a.left >= -result.dimensions!.width / 2 && a.right <= result.dimensions!.width / 2);
        assert.ok(a.top >= -result.dimensions!.depth / 2 && a.bottom <= result.dimensions!.depth / 2);
        assert.equal(propPlacementIssue(prop, { ...result, props: result.props.filter(other => other.id !== prop.id) }), null, prop.asset);
        assert.equal(reachable(prop.x, prop.z, 3), true, `unreachable ${prop.asset}`);
        for (const other of [...original.props, ...original.zones, ...(original.roadways ?? []), ...paths].map(p => ({ rotation: 0, ...p }) as RoomLayoutProp).concat(added.filter(p => p !== prop))) {
          const b = sportsBounds(other);
          assert.ok(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom, `${prop.asset} overlaps ${other.id}`);
        }
      }
      assert.equal(readRoomLayout({ layout: result }).props.length, result.props.length);
      assert.equal(addTemplateSports(result), result);
    }
  }
});

test("template sports respect flags, reuse their park, rotate east and preserve saturated maps", () => {
  const empty: RoomLayout = { version: 1, props: [], zones: [], walls: [], doors: [], dimensions: { width: 200, depth: 900 } };
  assert.equal(addTemplateSports(empty, () => false), empty);
  const first = addTemplateSports(empty, asset => asset === "activity-kart");
  const next = addTemplateSports(first);
  assert.equal(next.props.length, 9);
  assert.deepEqual(next.dimensions, first.dimensions);
  assert.equal(next.floors!.length, first.floors!.length);
  assert.ok(next.props.every(p => p.rotation === Math.PI / 2));
  for (const prop of next.props) {
    const b = sportsBounds(prop);
    assert.ok(b.left >= 100 && b.right <= next.dimensions!.width / 2);
  }
  const full = { ...empty, dimensions: { width: 1000, depth: 1000 } };
  assert.equal(addTemplateSports(full), full);
});

test("new placement offers current template choices and mounts while retaining saved legacy lookup", () => {
  for (const item of TRANSPORTERS) assert.equal(isTemplatePropAsset(item.id), true, item.id);
  assert.equal(TRANSPORTERS.length, 40);
  for (const item of LEGACY_TRANSPORTERS) {
    assert.equal(isTemplatePropAsset(item.id), false, item.id);
    assert.ok(roomPropDefinition(item.id), "saved vehicles still have definitions");
  }
  for (const set of PROP_SETS) for (const item of set.items) assert.equal(isTemplatePropAsset(item.asset), true, set.id + " " + item.asset);
  assert.ok(ROOM_PROP_CATALOG.filter(item => !isTemplatePropAsset(item.asset)).length > 1000);
});

test("template asset allowlist covers generated maps across seeds and office sizes", () => {
  const missing = new Set<string>();
  for (const [teamCount, peoplePerTeam] of [[1, 14], [2, 15], [10, 15], [20, 30]] as const) for (const seed of [3, 7, 12]) {
    const input = { teamCount, peoplePerTeam, totalPeople: teamCount * peoplePerTeam, seed };
    for (const generate of [generateGardenTown, generateResidentialVillage]) {
      const { layout } = generate(input);
      for (const item of layout.props) if (!isTemplatePropAsset(item.asset)) missing.add(item.asset);
    }
    if (teamCount <= 10) for (const item of createCampusOfficeDraft(input, "empty").layout.props) if (!isTemplatePropAsset(item.asset)) missing.add(item.asset);
  }
  assert.deepEqual([...missing].sort(), [], "regenerate with pnpm --filter @gammyverse/shared props:templates when template choices change");
});
