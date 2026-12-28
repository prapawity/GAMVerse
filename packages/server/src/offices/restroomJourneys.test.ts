import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayoutZone } from "@gammyverse/shared";
import { accessibleRestrooms, insideRestroom } from "./restroomJourneys.js";

const RESTROOM: RoomLayoutZone = { id: "restroom", kind: "restroom", name: "Restroom", x: 5, z: 2, width: 4, depth: 4, color: "#ffffff" };

test("restroom candidates exclude denied rooms and other room types", () => {
  const zones = [RESTROOM, { ...RESTROOM, id: "denied" }, { ...RESTROOM, id: "meeting", kind: "meeting" as const }];
  assert.deepEqual(accessibleRestrooms(zones, id => id !== "denied"), [RESTROOM]);
  assert.deepEqual(accessibleRestrooms(zones, () => false), []);
});

test("a restroom destination must be inside the current accessible geometry", () => {
  assert.equal(insideRestroom({ x: 5, z: 2 }, [RESTROOM]), true);
  assert.equal(insideRestroom({ x: 7, z: 2 }, [RESTROOM]), false);
  assert.equal(insideRestroom({ x: 5, z: 2 }, []), false);
});
