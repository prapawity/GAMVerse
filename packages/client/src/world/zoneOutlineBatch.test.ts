import assert from "node:assert/strict";
import { test } from "node:test";
import { createZoneOutlineBatch } from "./zoneOutlineBatch";

test("all zone outlines are one line batch, four edges per zone", () => {
  const lines = createZoneOutlineBatch([{ x: 0, z: 0, width: 4, depth: 2, color: "#ff0000" }, { x: 10, z: 0, width: 4, depth: 2, color: "#00ff00" }], 0.03);
  assert.equal(lines.geometry.getAttribute("position").count, 16);
});
