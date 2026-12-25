import assert from "node:assert/strict";
import test from "node:test";
import { createModelCache } from "../auth/characterModelCache.js";
import { characterModelDeletionEndpoint, characterModelFileEndpoint } from "./characterModelFile.js";
import type { HttpRequest, HttpResponse } from "./middleware.js";

const ID = "custom-00000000-0000-4000-8000-000000000001";
async function load(options: { session?: { username: string } | null; id?: string; tag?: string; read?: (id: string) => Promise<Buffer | null> } = {}) {
  let status = 200, reads = 0, sent: unknown;
  const headers: Record<string, string> = {};
  const response = { setHeader(name: string, value: string) { headers[name] = value; }, status(code: number) { status = code; return this; }, json(value: unknown) { sent = value; }, send(value: unknown) { sent = value; }, sendStatus(code: number) { status = code; } } as unknown as HttpResponse;
  const request = { params: { modelId: options.id ?? ID }, header: (name: string) => (name === "if-none-match" ? options.tag : undefined) } as unknown as HttpRequest;
  await characterModelFileEndpoint(request, response, { session: async () => (options.session === undefined ? { username: "bob" } : options.session), files: createModelCache(async (id) => { reads += 1; return options.read ? options.read(id) : Buffer.from("glTF"); }) });
  return { status, headers, reads, sent };
}

test("a link to an uploaded character opens nothing without a session, and reads nothing", async () => {
  const answer = await load({ session: null, tag: `"${ID}"` });
  assert.deepEqual([answer.status, answer.reads, answer.headers["Cache-Control"]], [401, 0, "no-store"]);
});

test("a signed-in colleague gets the file once and the browser keeps it", async () => {
  const first = await load();
  assert.deepEqual([first.status, String(first.sent), first.headers["Cache-Control"]], [200, "glTF", "private, max-age=31536000, immutable"]);
  const again = await load({ tag: `W/"other", ${first.headers.ETag}` });
  assert.deepEqual([again.status, again.reads, again.sent], [304, 0, undefined], "known from the id alone, without the database");
});

test("wrong ids and database trouble are not remembered by the browser", async () => {
  assert.deepEqual((({ status, reads }) => [status, reads])(await load({ id: "custom-1' OR 1=1" })), [404, 0]);
  const missing = await load({ read: async () => null });
  assert.deepEqual([missing.status, missing.headers["Cache-Control"]], [404, undefined]);
  const broken = await load({ read: async () => { throw new Error("connection to 10.0.0.1 refused"); } });
  assert.deepEqual([broken.status, broken.headers["Cache-Control"], broken.sent], [503, undefined, { error: "This character is not available right now." }]);
});

test("a deleted character cannot be loaded from memory any more; other people cannot delete it", async () => {
  const stored = new Map([[ID, "alice"]]), files = createModelCache(async (id) => (stored.has(id) ? Buffer.from("glTF") : null));
  const call = async (endpoint: typeof characterModelFileEndpoint, username: string | null) => {
    let status = 200;
    const response = { setHeader() {}, status(code: number) { status = code; return this; }, json() {}, send() {}, sendStatus(code: number) { status = code; } } as unknown as HttpResponse;
    await endpoint({ params: { modelId: ID }, header: () => undefined } as unknown as HttpRequest, response, {
      session: async () => (username ? { username } : null), files,
      remove: (async (person: string, id: string) => (stored.get(id) === person && stored.delete(id) ? { ok: true } : { error: "Model not found." })) as never,
    });
    return status;
  };
  assert.equal(await call(characterModelFileEndpoint, "bob"), 200);
  assert.deepEqual([await call(characterModelDeletionEndpoint, null), await call(characterModelDeletionEndpoint, "bob")], [401, 404]);
  assert.equal(await call(characterModelFileEndpoint, "bob"), 200, "still there");
  assert.equal(await call(characterModelDeletionEndpoint, "alice"), 204);
  assert.equal(await call(characterModelFileEndpoint, "bob"), 404);
});
