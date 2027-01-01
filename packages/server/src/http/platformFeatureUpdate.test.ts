import assert from "node:assert/strict";
import test from "node:test";
import { parsePlatformFeatureUpdate } from "./platformFeatureUpdate.js";

test("office creation accepts both boolean states and rejects invalid updates", () => {
  assert.deepEqual(parsePlatformFeatureUpdate("activity-kart", { enabled: false }), { key: "activityKart", enabled: false });
  assert.deepEqual(parsePlatformFeatureUpdate("office-creation", { enabled: false }), { key: "officeCreation", enabled: false });
  assert.deepEqual(parsePlatformFeatureUpdate("office-creation", { enabled: true }), { key: "officeCreation", enabled: true });
  assert.ok("error" in parsePlatformFeatureUpdate("office-creation", { enabled: "false" }));
  assert.deepEqual(parsePlatformFeatureUpdate("registration", { enabled: false }), { key: "registration", enabled: false });
  assert.ok("error" in parsePlatformFeatureUpdate("unknown", { enabled: false }));
  assert.ok("error" in parsePlatformFeatureUpdate("__proto__", { enabled: false }));
});

test("the JSON middleware passes a PATCH boolean to feature validation", async () => {
  const { EventEmitter } = await import("node:events");
  const { jsonBodyParser } = await import("./middleware.js");
  const request = Object.assign(new EventEmitter(), { method: "PATCH", path: "/features/office-creation", headers: {}, params: {}, header: () => undefined, destroy: () => {} });
  let continued = false;
  const response = { status: () => response, json: () => { throw new Error("unexpected parse error"); } };
  jsonBodyParser({ methods: ["POST", "PATCH", "PUT"] })(request as never, response as never, () => { continued = true; });
  request.emit("data", Buffer.from('{"enabled":false}'));
  request.emit("end");
  assert.equal(continued, true);
  assert.deepEqual(parsePlatformFeatureUpdate("office-creation", (request as { body?: unknown }).body), { key: "officeCreation", enabled: false });
});
