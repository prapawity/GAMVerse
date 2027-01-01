import assert from "node:assert/strict";
import test from "node:test";
import { ROOM_PROP_CATALOG, roomPropDefinition } from "./roomLayout.js";
import { PROP_SETS } from "./propSets.js";
import { TRANSPORTERS, LEGACY_TRANSPORTERS } from "./transporters.js";
import { isTemplatePropAsset } from "./templatePropAssets.js";
import { generateGardenTown } from "./town/generateGardenTown.js";
import { generateResidentialVillage } from "./village/generateResidentialVillage.js";
import { createCampusOfficeDraft } from "./campusFurnishing.js";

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
