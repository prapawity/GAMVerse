import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayoutFloor } from "../roomLayout.js";
import { EARTH } from "./outdoors/groundWork.js";
import { isVillagePathFloor } from "./pathFloor.js";

const area = { x: 0, z: 0, width: 2, depth: 3 };
const shows = (floor: Pick<RoomLayoutFloor, "id" | "look" | "steps" | "color">) => isVillagePathFloor({ ...area, ...floor });

test("the village overview includes the square, roads, small paths, bridges, stairs and meeting entrances", () => {
  assert.ok(shows({ id: "ground-1", look: "paving" }));
  assert.ok(shows({ id: "ground-2", look: "deck" }));
  assert.ok(shows({ id: "ground-3", look: "slabs", steps: "north" }));
  assert.ok(shows({ id: "ground-4", look: EARTH[0], color: EARTH[1] }));
  assert.ok(shows({ id: "garden-way-3", look: "sand" }));
  assert.ok(shows({ id: "river-path-e11", look: "sand" }));
  assert.ok(shows({ id: "team-10-table-entry", look: "paving" }));
});

test("the same materials on beaches, river banks, raised walls and rugs do not imply a road", () => {
  assert.ok(!shows({ id: "beach-1", look: "sand" }));
  assert.ok(!shows({ id: "ground-45", look: "sand", color: "#d9b26a" }));
  assert.ok(!shows({ id: "ground-46", look: "slabs" }));
  assert.ok(!shows({ id: "ground-50", look: "water", steps: "north" }));
  assert.ok(!shows({ id: "team-1-rug1", look: "paving" }));
  assert.ok(!shows({ id: "market-1-rug2", look: "paving" }));
  assert.ok(!shows({ id: "team-10-table-entry", look: "water" }));
});
