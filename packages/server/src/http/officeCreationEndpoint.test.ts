import assert from "node:assert/strict";
import test from "node:test";
import { createOfficeCreationLimiter, officeCreationEndpoint, OFFICES_PER_PERSON } from "./officeCreationEndpoint.js";

test("office creation requires authentication and an enabled platform switch", async () => {
  let created = 0, read = 0;
  let enabled = false;
  const deps = {
    limiter: createOfficeCreationLimiter(),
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

test("one person can create ten offices a day; a refused name does not count, and others are not affected", async () => {
  let created = 0;
  const deps = {
    limiter: createOfficeCreationLimiter(), readFeatures: async () => ({ officeCreation: true }),
    create: async (username: string, name: unknown) => { if (!name) throw new Error("Office name must be 2–64 characters."); created++; return { id: "id", name: String(name), ownerUsername: username, role: "owner" as const }; },
  };
  for (let i = 0; i < 20; i++) assert.equal((await officeCreationEndpoint({ username: "alice" }, "", deps)).status, 400);
  const answers = await Promise.all(Array.from({ length: 15 }, () => officeCreationEndpoint({ username: "alice" }, "Office", deps)));
  assert.deepEqual([answers.filter((answer) => answer.status === 201).length, answers.at(-1)!.status, created], [OFFICES_PER_PERSON, 429, OFFICES_PER_PERSON]);
  assert.equal((await officeCreationEndpoint({ username: "bob" }, "Office", deps)).status, 201);
});
