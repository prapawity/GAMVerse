import assert from "node:assert/strict";
import test from "node:test";
import { generateVillage } from "@gammyverse/shared";
import { minimumMapScale, occupiedMapSize, orbitZoomLimit, usableViewport } from "./zoomBounds";
import { clampMap2dScale, map2dWheelScale } from "../map2d/map2dProjection";
import { Map2dZoomRest } from "../map2d/map2dZoomRest";

test("a real twenty-person Village fills the wide viewport at its zoom-out limit", () => {
  const layout = generateVillage({ teamCount: 2, peoplePerTeam: 10, seed: 7 }).layout;
  const size = occupiedMapSize(layout, layout.dimensions!);
  const viewport = usableViewport(1920, 960);
  const minimum = minimumMapScale(size, viewport);
  assert.ok(size.width * minimum >= 1920 / (1.12 * 1.8), "wide viewport includes the requested extra zoom-out allowance");
  assert.equal(minimum, Math.max(1920 / size.width, 960 / size.depth) / 1.12 / 1.8);
  assert.equal(map2dWheelScale({ pxPerM: minimum, dpr: 1, minPxPerM: minimum }, 10000), minimum);
  assert.equal(map2dWheelScale({ pxPerM: minimum, dpr: 1, minPxPerM: minimum }, 10000, true), minimum);
  assert.ok(map2dWheelScale({ pxPerM: minimum, dpr: 1, minPxPerM: minimum }, -100) > minimum);
});

test("layout edits, usable HUD area and resize recalculate the limit", () => {
  const layout = generateVillage({ teamCount: 2, peoplePerTeam: 10, seed: 7 }).layout;
  const size = occupiedMapSize(layout, layout.dimensions!);
  const edited = { ...layout, zones: [...layout.zones, { ...layout.zones[0]!, x: 1000, z: 1000 }] };
  const extended = occupiedMapSize(edited, layout.dimensions!);
  assert.ok(extended.width > size.width && extended.depth > size.depth);
  assert.ok(minimumMapScale(extended, usableViewport(1920, 960)) < minimumMapScale(size, usableViewport(1920, 960)));
  assert.deepEqual(usableViewport(1920, 960, { left: 300, right: 1900, top: 50, bottom: 900 }), { width: 1600, depth: 850 });
  assert.notEqual(minimumMapScale(size, usableViewport(390, 844)), minimumMapScale(size, usableViewport(1920, 960)));
  assert.deepEqual(occupiedMapSize({ ...layout, zones: [], walls: [], props: [] }, { width: 200, depth: 100 }), { width: 200, depth: 100 });
});

test("zoom resting cannot cross the content cap and zoom-in responds immediately", () => {
  const rest = new Map2dZoomRest(), minPxPerM = 13.7;
  for (let now = 0; now < 1000; now += 50) assert.ok(rest.show({ pxPerM: minPxPerM, minPxPerM, dpr: 1 }, now, false).pxPerM >= minPxPerM);
  assert.ok(rest.show({ pxPerM: minPxPerM * 1.5, minPxPerM, dpr: 1 }, 1050, false).pxPerM > minPxPerM);
  assert.equal(clampMap2dScale(0, 1, minPxPerM), minPxPerM);
});

test("3D cap respects perspective, elevation and viewport without depending on orbit heading", () => {
  const size = { width: 120, depth: 300 };
  const wide = orbitZoomLimit(size, usableViewport(1920, 960), 0.5, 38);
  const phone = orbitZoomLimit(size, usableViewport(390, 844), 0.5, 38);
  assert.ok(wide > 0 && phone > 0);
  assert.notEqual(wide, phone);
  assert.notEqual(wide, orbitZoomLimit(size, usableViewport(1920, 960), 0.9, 38));
  assert.equal(wide, orbitZoomLimit({ width: 300, depth: 120 }, usableViewport(1920, 960), 0.5, 38));
  assert.ok(Math.abs(wide - 269.2534776814224) < 0.000001, "extends the previous 179.5023 m cap by 50%");
});
