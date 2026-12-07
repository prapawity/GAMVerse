import assert from "node:assert/strict";
import test from "node:test";
import { ROOM_PROP_BLOCK_SIZE_M, roomPropBlockFootprint, snapPropCenterToGrid } from "./roomLayoutProps.ts";
import { ROOM_PROP_CATALOG } from "./index.ts";

test("the editor grid is half a metre, so small furniture takes real-size cells", () => {
  assert.equal(ROOM_PROP_BLOCK_SIZE_M, 0.5);
  assert.deepEqual(roomPropBlockFootprint(0.38, 0.38), { width: 0.5, depth: 0.5 });
  assert.deepEqual(roomPropBlockFootprint(1.2, 0.6), { width: 1.5, depth: 1 });
  const chair = ROOM_PROP_CATALOG.find(item => item.asset === "vx-chair-compact-wood-oak")!;
  assert.deepEqual([chair.width, chair.depth], [0.5, 0.5]);
});

test("snapping puts the footprint edge on the grid and keeps it inside the bounds", () => {
  assert.equal(snapPropCenterToGrid(3.3, 0.5, 0, 10), 3.25, "edge 3.05 -> 3.0, centre 3.25");
  assert.equal(snapPropCenterToGrid(3.6, 1, 0, 10), 3.5, "edge 3.1 -> 3.0");
  assert.equal(snapPropCenterToGrid(9.9, 1, 0, 10), 9.5, "clamped to the far edge");
  assert.equal(snapPropCenterToGrid(-2, 1, 0.1, 10), 1, "clamped past the near wall clearance");
  assert.equal(snapPropCenterToGrid(1, 3, 0, 2), null, "does not fit");
});
