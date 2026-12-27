import assert from "node:assert/strict";
import test from "node:test";
import { registerShareLinkEndpoints } from "./shareLinkEndpoints.js";
import type { HttpRequest, HttpResponse } from "./middleware.js";
import { OfficeShareLinks } from "../offices/shareLinks.js";

test("every share endpoint rejects an unauthenticated request before accessing storage", async () => {
  const handlers: Parameters<Parameters<typeof registerShareLinkEndpoints>[0]["post"]>[1][] = [];
  const register = (_path: string, handler: typeof handlers[number]) => { handlers.push(handler); };
  registerShareLinkEndpoints({ get: register, post: register, delete: register }, { session: async () => null });
  const HTTP_UNAUTHORIZED_STATUS = 401;
  for (const handler of handlers) {
    let status: number | undefined;
    const response = { setHeader() {}, status(value: number) { status = value; return this; }, json(body: unknown) { assert.deepEqual(body, { error: "Authentication required." }); } } as unknown as HttpResponse;
    await handler({} as HttpRequest, response);
    assert.equal(status, HTTP_UNAUTHORIZED_STATUS);
  }
  const SHARE_ENDPOINTS_COUNT = 3;
  assert.equal(handlers.length, SHARE_ENDPOINTS_COUNT);
});
test("share acceptance rejects malformed tokens before storage", async () => {
  const store = new OfficeShareLinks(null);
  await assert.rejects(store.accept("alice", { token: "not-a-token" }), /no longer works/);
});

test("link deletion carries its validated kind and preserves old many-person requests", async () => {
  let remove!: Parameters<Parameters<typeof registerShareLinkEndpoints>[0]["delete"]>[1];
  const calls: unknown[][] = [];
  const store = { revoke: async (...args: unknown[]) => { calls.push(args); } } as unknown as OfficeShareLinks;
  registerShareLinkEndpoints({ get() {}, post() {}, delete(_path, handler) { remove = handler; } }, {
    store, session: async () => ({ username: "owner" }) as Awaited<ReturnType<typeof import("./middleware.js").requestSession>>,
  });
  const request: HttpRequest = {
    method: "DELETE", path: "/offices/office/share-links/same-id", params: { officeId: "office", linkId: "same-id" },
    headers: {}, header() { return undefined; }, on() {}, destroy() {},
  };
  for (const [query, expectedKind] of [[undefined, "many"], [{}, "many"], [{ kind: "once" }, "once"], [{ kind: "many" }, "many"]] as const) {
    let status: number | undefined;
    const response = { setHeader() {}, sendStatus(value: number) { status = value; } } as unknown as HttpResponse;
    await remove({ ...request, query }, response);
    assert.equal(status, 204);
    assert.deepEqual(calls.at(-1), ["owner", "office", "same-id", expectedKind]);
  }
  const validCalls = calls.length;
  for (const kind of ["join", "share", "", "null", "1", ["once"], ["once", "many"]]) {
    let status: number | undefined;
    const response = { setHeader() {}, status(value: number) { status = value; return this; }, json() {} } as unknown as HttpResponse;
    await remove({ ...request, query: { kind } }, response);
    assert.equal(status, 400);
    assert.equal(calls.length, validCalls, "invalid kinds never reach storage");
  }
});
