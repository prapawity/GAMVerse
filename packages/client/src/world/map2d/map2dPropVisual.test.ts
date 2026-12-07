import assert from "node:assert/strict";
import test from "node:test";
import { map2dPropDetailVisible, map2dPropKind } from "./map2dPropVisual";

test("actual desk, seat and storage assets get their furniture silhouette", () => {
  assert.equal(map2dPropKind("vx-desk-computer-oak"), "table");
  assert.equal(map2dPropKind("vx-chair-compact-fabric-navy"), "chair");
  assert.equal(map2dPropKind("vx-sofa-two-teal"), "sofa");
  assert.equal(map2dPropKind("vx-bench-slat-oak"), "bench");
  assert.equal(map2dPropKind("vx-shelving-books-oak"), "bookcase");
  assert.equal(map2dPropKind("vx-shelving-boxes-oak"), "storage");
});
test("monitor and foliage use actual object name, not pack name", () => {
  assert.equal(map2dPropKind("vx-gadget-laptop-graphite"), "monitor");
  assert.equal(map2dPropKind("vx-potted-ficus-white"), "plant");
  assert.equal(map2dPropKind("vx-tree-palm-green"), "tree");
  assert.equal(map2dPropKind("vx-tree-bush-green"), "fallback");
});
test("unsupported compound geometry and unrelated names retain catalog previews", () => {
  for (const asset of ["vx-desk-dual-oak", "vx-sofa-three-teal", "vx-lamp-table-white", "vx-dining-table-four-oak", "vx-gadget-phone-dock-steel", "unknown-chairlift"])
    assert.equal(map2dPropKind(asset), "fallback", asset);
});
test("fine furniture detail requires readable width and depth", () => {
  assert.equal(map2dPropDetailVisible(8, 8), false);
  assert.equal(map2dPropDetailVisible(60, 5), false);
  assert.equal(map2dPropDetailVisible(12, 12), true);
  assert.equal(map2dPropDetailVisible(120, 40), true);
});
