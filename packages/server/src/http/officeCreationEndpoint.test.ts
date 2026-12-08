import assert from "node:assert/strict";
import test from "node:test";
import { officeCreationEndpoint } from "./officeCreationEndpoint.js";

test("office creation requires authentication and an enabled platform switch", async () => {
  let created = 0, read = 0;
  let enabled = false;
  const deps = {
    readFeatures: async () => { read++; return { officeCreation: enabled }; },
    create: async (username: string, name: unknown) => { created++; return { id: "id", name: String(name), ownerUsername: username, role: "owner" as const }; },
  };
  assert.equal((await officeCreationEndpoint(null, "Office", deps)).status, 401);
  assert.equal(read, 0);
  assert.equal((await officeCreationEndpoint({ username: "admin" }, "Office", deps)).status, 423);
  assert.equal(created, 0);
  enabled = true;
  assert.deepEqual(await officeCreationEndpoint({ username: "alice" }, "Office", deps), { status: 201, body: { office: { id: "id", name: "Office", ownerUsername: "alice", role: "owner" } } });
  assert.equal(created, 1);
  assert.equal((await officeCreationEndpoint({ username: "alice" }, "Office", { ...deps, readFeatures: async () => { throw new Error("offline"); } })).status, 503);
  assert.equal(created, 1);
});
