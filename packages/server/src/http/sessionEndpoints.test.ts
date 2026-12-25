import assert from "node:assert/strict";
import test from "node:test";
import type { HttpRequest, HttpResponse } from "./middleware.js";
import { registerSessionEndpoints, setSessionCookie } from "./sessionEndpoints.js";

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;
type Cookie = { name: string; value?: string; options: Record<string, unknown> };
function harness(valid = "good-token") {
  const handlers = new Map<string, (request: HttpRequest, response: HttpResponse) => Promise<void>>(), revoked: unknown[] = [];
  registerSessionEndpoints({ get: (path, handler) => { handlers.set(`GET ${path}`, handler); }, post: (path, handler) => { handlers.set(`POST ${path}`, handler); } }, {
    read: (async (token: string | undefined) => (token === valid ? { username: "alice", role: "user" } : null)) as never,
    revoke: (async (token: string | undefined) => { revoked.push(token); }) as never,
  });
  const call = async (key: string, cookie?: string) => {
    const out = { status: 200, body: undefined as unknown, set: [] as Cookie[], cleared: [] as Cookie[] };
    const response = {
      status(code: number) { out.status = code; return this; }, json(value: unknown) { out.body = value; }, sendStatus(code: number) { out.status = code; },
      cookie(name: string, value: string, options: Record<string, unknown>) { out.set.push({ name, value, options }); return this; },
      clearCookie(name: string, options: Record<string, unknown>) { out.cleared.push({ name, options }); return this; },
    } as unknown as HttpResponse;
    await handlers.get(key)!({ header: (name: string) => (name === "cookie" ? cookie : undefined) } as unknown as HttpRequest, response);
    return out;
  };
  return { call, revoked };
}

test("the cookie lasts as long as a session can, not only 7 days, and scripts cannot read it", () => {
  const set: Cookie[] = [];
  setSessionCookie({ cookie(name: string, value: string, options: Record<string, unknown>) { set.push({ name, value, options }); } } as unknown as HttpResponse, "token");
  assert.deepEqual([set[0]!.name, set[0]!.value, set[0]!.options.maxAge], ["gv_session", "token", NINETY_DAYS_MS]);
  assert.deepEqual([set[0]!.options.httpOnly, set[0]!.options.sameSite, set[0]!.options.path], [true, "lax", "/"]);
});

test("opening the app gives the same cookie its full time again; without a session there is none", async () => {
  const h = harness();
  const known = await h.call("GET /auth/me", "theme=dark; gv_session=good-token");
  assert.deepEqual([known.status, known.body], [200, { user: { username: "alice", role: "user" } }]);
  assert.deepEqual(known.set.map(({ name, value, options }) => [name, value, options.maxAge]), [["gv_session", "good-token", NINETY_DAYS_MS]]);
  for (const cookie of [undefined, "gv_session=ended"]) {
    const refused = await h.call("GET /auth/me", cookie);
    assert.deepEqual([refused.status, refused.set], [401, []]);
  }
});

test("signing out ends the session on the server and removes the cookie", async () => {
  const h = harness(), out = await h.call("POST /auth/logout", "gv_session=good-token");
  assert.deepEqual([out.status, h.revoked, out.cleared.map((cookie) => [cookie.name, cookie.options.path])], [204, ["good-token"], [["gv_session", "/"]]]);
});
