import assert from "node:assert/strict";
import { test } from "node:test";
import type { RoomLayoutProp } from "@gammyverse/shared";
import { placementFeedback } from "./placementFeedback";

const crate = (id: string, x: number, z: number): RoomLayoutProp => ({ id, asset: "ship-cargo-crate", x, z, width: 1, depth: 1, rotation: 0, collision: true });
const layout = (props: RoomLayoutProp[]) => ({ props, walls: [], doors: [], zones: [] });

test("the ghost reports a rule break and shows guides to props in line with it", () => {
  assert.equal(placementFeedback("ship-cargo-crate", 0.3, 0, layout([crate("a", 0, 0)])).issue, "overlap");
  const { issue, guides } = placementFeedback("ship-cargo-crate", 3, 0, layout([crate("a", 0, 0), crate("b", 3, 4)]));
  assert.equal(issue, null);
  assert.deepEqual(guides.map((g) => g.axis).sort(), ["x", "z"]);
});
