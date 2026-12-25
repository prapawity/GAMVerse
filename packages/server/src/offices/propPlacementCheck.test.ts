import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayoutProp } from "@gammyverse/shared";
import { changedPropPlacementError } from "./propPlacementCheck.js";

const geometry = { walls: [], doors: [], zones: [{ id: "r", name: "R", kind: "meeting" as const, x: 0, z: 0, width: 10, depth: 10, color: "#fff" }] };
const crate = (id: string, x: number): RoomLayoutProp => ({ id, asset: "vx-crate-big-oak", x, z: 0, width: 1, depth: 1, rotation: 0, collision: true });

test("a save that moves a prop onto another is refused", () => {
  assert.match(changedPropPlacementError([crate("a", 0), crate("b", 3)], [crate("a", 0), crate("b", 0.4)], geometry) ?? "", /Overlaps/);
});

test("props that did not change are not re-checked, so older offices stay editable", () => {
  const legacy = [crate("a", 0), crate("b", 0.4)];
  assert.equal(changedPropPlacementError(legacy, [...legacy, crate("c", 3)], geometry), null);
});

test("a generated office's first save (thousands of new props) is checked quickly", () => {
  const PROP_COUNT = 3000, WALL_COUNT = 1500, DOOR_COUNT = 400, BUDGET_MS = 1500;
  const walls = Array.from({ length: WALL_COUNT }, (_, i) => ({ id: `w${i}`, x: (i % 50) * 20, z: Math.floor(i / 50) * 20 + 10, axis: "horizontal" as const, length: 4, thickness: 0.2, height: 2.5, color: "#fff" }));
  const doors = Array.from({ length: DOOR_COUNT }, (_, i) => ({ id: `d${i}`, wallId: `w${i}`, offset: 0, width: 1 }));
  const next = Array.from({ length: PROP_COUNT }, (_, i) => ({ id: `p${i}`, asset: "vx-potted-fern-white", x: (i % 60) * 15 + 3, z: Math.floor(i / 60) * 12 + 3, rotation: 0, width: 0.6, depth: 0.6, collision: true }));
  const started = performance.now();
  changedPropPlacementError([], next as never, { walls: walls as never, doors: doors as never, zones: [] });
  assert.ok(performance.now() - started < BUDGET_MS, `took ${Math.round(performance.now() - started)} ms`);
});

test("a save that puts something on a person is refused by the name of the thing; what stood there before is not checked", () => {
  const people = [{ x: 0.5, z: 0 }];
  assert.match(changedPropPlacementError([crate("a", 3)], [crate("a", 0)], geometry, people) ?? "", /^Somebody is standing where you put ".+"\. Wait a moment, or choose another place\.$/);
  assert.equal(changedPropPlacementError([crate("a", 0)], [crate("a", 0), crate("b", 3)], geometry, people), null);
  assert.equal(changedPropPlacementError([], [crate("a", 0)], geometry), null);
});
