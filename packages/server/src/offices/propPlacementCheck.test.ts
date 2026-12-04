import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayoutProp } from "@gammyverse/shared";
import { changedPropPlacementError } from "./propPlacementCheck.js";

const geometry = { walls: [], doors: [], zones: [{ id: "r", name: "R", kind: "meeting" as const, x: 0, z: 0, width: 10, depth: 10, color: "#fff" }] };
const crate = (id: string, x: number): RoomLayoutProp => ({ id, asset: "ship-cargo-crate", x, z: 0, width: 1, depth: 1, rotation: 0, collision: true });

test("a save that moves a prop onto another is refused", () => {
  assert.match(changedPropPlacementError([crate("a", 0), crate("b", 3)], [crate("a", 0), crate("b", 0.4)], geometry) ?? "", /Overlaps/);
});

test("props that did not change are not re-checked, so older offices stay editable", () => {
  const legacy = [crate("a", 0), crate("b", 0.4)];
  assert.equal(changedPropPlacementError(legacy, [...legacy, crate("c", 3)], geometry), null);
});
