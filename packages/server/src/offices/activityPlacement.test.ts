import test from "node:test";
import assert from "node:assert/strict";
import { roomPropDefinition, isTemplatePropAsset, activityFeature } from "@gammyverse/shared";
import { DEFAULT_PLATFORM_FEATURES } from "../infra/platformFeatures.js";
import { parsePlatformFeatureUpdate } from "../http/platformFeatureUpdate.js";
import { checkActivityPlacement } from "./activityPlacement.js";

for (const asset of ["activity-race", "activity-chess", "activity-basketball", "activity-badminton", "activity-pingpong", "activity-golf", "activity-football", "activity-tennis"]) {
  test(asset + " is map-only and respects its switch without blocking unrelated saves", async () => {
    const def = roomPropDefinition(asset)!;
    assert.equal(def.editorRole, "map-component");
    assert.equal(isTemplatePropAsset(asset), true);
    const key = activityFeature(asset)!;
    assert.deepEqual(parsePlatformFeatureUpdate(asset, { enabled: false }), { key, enabled: false });
    const court = { asset, width: def.width, depth: def.depth, collision: def.collision, id: "one", x: 0, z: 0, rotation: 0 };
    const off = async () => ({ ...DEFAULT_PLATFORM_FEATURES, [key]: false });
    const on = async () => DEFAULT_PLATFORM_FEATURES;
    await checkActivityPlacement([], [court], "admin", on);
    await assert.rejects(checkActivityPlacement([], [court], "member", on), /map editors/);
    await assert.rejects(checkActivityPlacement([court], [], "member", on), /map editors/);
    await assert.rejects(checkActivityPlacement([], [court], "owner", off), /disabled/);
    await assert.rejects(checkActivityPlacement([court], [{ ...court, x: 1 }], "owner", off), /disabled/);
    await checkActivityPlacement([court], [court], "member", off);
    await checkActivityPlacement([court], [], "admin", off);
  });
}
