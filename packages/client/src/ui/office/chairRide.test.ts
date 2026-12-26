import assert from "node:assert/strict";
import test from "node:test";
import { chairRide } from "./chairRide";
test("the confirmed state drives the label and occupied travel modes explain why sitting is unavailable", () => {
  assert.deepEqual(chairRide({}, false, "stop"), { state: "off" });
  assert.deepEqual(chairRide({ rollingChair: true }, false, "stop"), { state: "riding" });
  for (const person of [undefined, { vehicleId: "car" }, { sittingPropId: "seat" }])
    assert.deepEqual(chairRide(person, false, "stop"), { state: "unavailable", why: "stop" });
  assert.deepEqual(chairRide({}, true, "stop"), { state: "unavailable", why: "stop" });
});
