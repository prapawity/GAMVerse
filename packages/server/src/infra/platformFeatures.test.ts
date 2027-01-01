import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_PLATFORM_FEATURES } from "./platformFeatures.js";

test("googleSignIn defaults off while editing flags default on", () => {
  assert.deepEqual(DEFAULT_PLATFORM_FEATURES, { activityRace: true, activityChess: true, activityBasketball: true, activityBadminton: true, activityKart: true, activityTennis: true, activityGolf: true, activityFootball: true, activityPingpong: true, mapEditing: true, propEditing: true, googleSignIn: false, officeCreation: true, registration: true });
});
