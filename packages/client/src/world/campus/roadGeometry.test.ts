import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayoutRoadway } from "@gammyverse/shared";
import { mergeRoadwayRectangles, roadSurfaceTextureSize, visibleRoadRanges } from "./roadGeometry.js";

const road = (id: string, width: number, depth: number, kind: "major" | "small" = "major", x = 0, z = 0): RoomLayoutRoadway => ({ id, width, depth, kind, x, z });
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("road surfaces retain the original 8 cm join overlap and empty input", () => {
  assert.deepEqual(mergeRoadwayRectangles([]), []);
  assert.deepEqual(mergeRoadwayRectangles([road("one", 10, 2)]), [{ left: -5.04, right: 5.04, top: -1.04, bottom: 1.04 }]);
});
test("crossings form a non-overlapping union rather than doubled transparent road surfaces", () => {
  const rectangles = mergeRoadwayRectangles([road("horizontal", 10, 2), road("vertical", 2, 10)]);
  close(rectangles.reduce((sum, r) => sum + (r.right - r.left) * (r.bottom - r.top), 0), 10.08 * 2.08 * 2 - 2.08 ** 2);
  for (let i = 0; i < rectangles.length; i++) for (let j = i + 1; j < rectangles.length; j++) {
    const a = rectangles[i]!, b = rectangles[j]!;
    close(Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)), 0);
  }
});
test("major roads own crossing paint even when the smaller road appears first", () => {
  const small = road("small", 10, 2, "small"), major = road("major", 2, 10);
  assert.deepEqual(visibleRoadRanges(small, [small, major]), [[-5, -1.12], [1.12, 5]]);
  assert.deepEqual(visibleRoadRanges(major, [small, major]), [[-5, 5]]);
});
test("equal-priority crossings use stable input order; parallel and distant roads do not block paint", () => {
  const horizontal = road("h", 10, 2), vertical = road("v", 2, 10);
  assert.deepEqual(visibleRoadRanges(horizontal, [horizontal, vertical]), [[-5, 5]]);
  assert.deepEqual(visibleRoadRanges(vertical, [horizontal, vertical]), [[-5, -1.12], [1.12, 5]]);
  assert.deepEqual(visibleRoadRanges(horizontal, [road("parallel", 8, 1), road("far", 2, 10, "major", 0, 20), horizontal]), [[-5, 5]]);
});
test("crossing intervals merge and clamp without paint fragments behind another crossing", () => {
  const small = road("s", 10, 2, "small"), broad = road("wide", 20, 30);
  assert.deepEqual(visibleRoadRanges(small, [small, broad]), []);
  const first = road("a", 2, 20, "major", -0.5), second = road("b", 2, 20, "major", 0.5);
  assert.deepEqual(visibleRoadRanges(small, [small, first, second]), [[-5, -1.62], [1.62, 5]]);
});
test("road textures preserve supersampling, maximum dimension and pixel budget", () => {
  assert.deepEqual(roadSurfaceTextureSize(20, 10), { width: 160, height: 80 });
  assert.deepEqual(roadSurfaceTextureSize(1000, 1000), { width: 2829, height: 2829 });
  assert.deepEqual(roadSurfaceTextureSize(2000, 10), { width: 4096, height: 21 });
  assert.deepEqual(roadSurfaceTextureSize(0, 0), { width: 1, height: 1 });
});
