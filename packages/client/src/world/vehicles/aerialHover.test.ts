import assert from "node:assert/strict";
import test from "node:test";
import { mountedVehicleHoverHeightM } from "./aerialHover";

test("aircraft rise visibly while other vehicles stay on their existing visual plane", () => {
  for (const id of ["transport-airplane", "transport-helicopter", "transport-shuttle", "transport-starfighter", "transport-airship"]) assert.ok(mountedVehicleHoverHeightM(id) >= 0.6, id);
  for (const id of ["transport-hover-bike", "car-sedan", "", "unknown"]) assert.equal(mountedVehicleHoverHeightM(id), 0, id);
});
