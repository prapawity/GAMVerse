import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayout } from "@gammyverse/shared";
import { existingWallPlan, wallPlan } from "./wallPlan";

test("a different prop list can reuse the walls of an open view but an edited wall, floor or door cannot", () => {
  const layout: RoomLayout = { version: 1, ground: { look: "grass" }, props: [], zones: [], walls: [], doors: [], floors: [] };
  const plan = wallPlan(layout);
  assert.equal(existingWallPlan({ ...layout, props: [] }), plan);
  for (const key of ["doors", "zones", "walls", "floors"] as const) {
    assert.equal(existingWallPlan({ ...layout, [key]: [] }), undefined);
  }
  assert.notEqual(wallPlan({ ...layout, dimensions: { width: 40, depth: 36 } }), plan);
});
