import assert from "node:assert/strict";
import test from "node:test";
import { loadGltfAsset } from "./loaders";

test("an uploaded character is requested with the session cookie, also from another port", async () => {
  const original = globalThis.fetch, requests: Request[] = [];
  globalThis.fetch = (async (input: Request) => { requests.push(input); return new Response("", { status: 401 }); }) as typeof fetch;
  try { await assert.rejects(loadGltfAsset("https://localhost:2567/auth/models/custom-1/model")); }
  finally { globalThis.fetch = original; }
  assert.deepEqual(requests.map((request) => request.credentials), ["include"]);
});
