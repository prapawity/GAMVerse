import assert from "node:assert/strict";
import test from "node:test";
import { togglePlatformFeature } from "./platformFeatureSwitch";

test("office creation switch sends the correct feature name and a boolean", async () => {
  const calls: { url: string; method: string; body: unknown }[] = [];
  const fetcher = (async (url: string | URL, init?: RequestInit) => {
    calls.push({ url: String(url), method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : null });
    return { ok: true, json: async () => ({ mapEditing: true, propEditing: true, officeCreation: calls.length === 1 }) } as Response;
  }) as typeof fetch;
  await togglePlatformFeature("https://office.test", "officeCreation", fetcher);
  assert.deepEqual(calls, [
    { url: "https://office.test/offices/platform-features", method: "GET", body: null },
    { url: "https://office.test/api/maintainer/features/office-creation", method: "PATCH", body: { enabled: false } },
  ]);
});

test("a maintainer can turn new accounts off", async () => {
  const calls: string[] = [];
  const fetcher = (async (url: string | URL, init?: RequestInit) => { calls.push(`${String(url)} ${String(init?.body)}`); return { ok: true, json: async () => ({ registration: true }) } as Response; }) as typeof fetch;
  await togglePlatformFeature("", "registration", fetcher);
  assert.equal(calls[1], '/api/maintainer/features/registration {"enabled":false}');
});

test("an API missing the feature fails clearly without sending an invalid update", async () => {
  let calls = 0;
  const fetcher = (async () => { calls++; return { ok: true, json: async () => ({ mapEditing: true, propEditing: true }) } as Response; }) as typeof fetch;
  await assert.rejects(togglePlatformFeature("", "officeCreation", fetcher), /restart the API service/);
  assert.equal(calls, 1);
});
