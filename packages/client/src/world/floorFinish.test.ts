import assert from "node:assert/strict";
import test from "node:test";
import { floorFinishFor } from "./floorFinish.ts";

test("each room type gets its own floor", () => {
  assert.equal(floorFinishFor({ id: "team-1-office-1", kind: "private" }), "parquet");
  assert.equal(floorFinishFor({ id: "meeting-small-1", kind: "meeting" }), "carpet");
  assert.equal(floorFinishFor({ id: "shared-lobby", kind: "meeting" }), "deck");
  assert.equal(floorFinishFor({ id: "shared-cafeteria", kind: "meeting" }), "checker");
  assert.equal(floorFinishFor({ id: "shared-lounge", kind: "meeting" }), "planks");
  assert.equal(floorFinishFor({ id: "shared-restroom-1", kind: "restroom" }), "mosaic");
});
