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

test("park water, paths and bridges use their own ground colors instead of green fallback tiles", async () => {
  const { drawMap2dProp } = await import("./map2dPropDrawing");
  const fills: string[] = [];
  let fillStyle = "";
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get: (_target, key) => key === "fillRect" ? () => fills.push(fillStyle) : () => undefined,
    set: (_target, key, value) => { if (key === "fillStyle") fillStyle = String(value); return true; },
  });
  const p = { center: { x: 0, z: 0 }, pxPerM: 10, widthPx: 400, heightPx: 400, dpr: 1 };
  for (const asset of ["civic-park-water", "civic-park-path", "civic-park-bridge"]) {
    drawMap2dProp(ctx, p, { id: asset, asset, x: 0, z: 0, width: 2, depth: 2, rotation: 0, collision: false });
  }
  assert.deepEqual(fills.filter(color => ["#4da5b8", "#e0d5bb", "#b28d69"].includes(color)), ["#4da5b8", "#e0d5bb", "#b28d69"]);
});

test("generated park ponds use the actual tree models while user water stays water", async () => {
  const { isCivicForestThicket, loadCivicForestThicket, FOREST_TREES } = await import("../civicForest");
  const generated = { id: "campus-civic-park-pond-3-1", asset: "civic-park-water", width: 6, depth: 8 };
  assert.ok(isCivicForestThicket(generated));
  assert.equal(isCivicForestThicket({ ...generated, id: "my-water" }), false);
  const model = await loadCivicForestThicket(generated.width, generated.depth);
  assert.equal(model.children.length, FOREST_TREES.length);
  assert.equal(model.userData.realScale, true);
  for (const [index, child] of model.children.entries()) {
    assert.equal(child.position.x, FOREST_TREES[index]!.x * generated.width);
    assert.equal(child.position.z, FOREST_TREES[index]!.z * generated.depth);
    assert.ok(child.children.some(mesh => mesh.userData.sharedRoomPropGeometry), "uses a real shared voxel tree model");
  }
});
