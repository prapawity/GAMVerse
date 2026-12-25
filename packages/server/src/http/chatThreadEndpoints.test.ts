import assert from "node:assert/strict";
import test from "node:test";
import { listChatThreads, markChatRead } from "../offices/chatReads.js";
import type { HttpRequest, HttpResponse } from "./middleware.js";
import { registerChatThreadEndpoints } from "./chatThreadEndpoints.js";

function harness(session: { username: string } | null, member: boolean) {
  const queries: { sql: string; values: unknown[] }[] = [];
  const store = { query: async (sql: string, values: unknown[]) => { queries.push({ sql, values }); return { rows: [] }; } } as never;
  const role = async () => (member ? "user" : null);
  const handlers = new Map<string, (request: HttpRequest, response: HttpResponse) => Promise<void>>();
  registerChatThreadEndpoints({ get: (path, handler) => { handlers.set(`GET ${path}`, handler); }, post: (path, handler) => { handlers.set(`POST ${path}`, handler); } }, {
    session: async () => session, list: (username, officeId) => listChatThreads(username, officeId, store, role), markRead: (username, officeId, body) => markChatRead(username, officeId, body, store, role),
  });
  const call = async (key: string, body?: unknown) => {
    let status = 200, answer: unknown;
    const response = { setHeader() {}, status(code: number) { status = code; return this; }, json(value: unknown) { answer = value; }, sendStatus(code: number) { status = code; } } as unknown as HttpResponse;
    await handlers.get(key)!({ params: { officeId: "office" }, body } as unknown as HttpRequest, response);
    return { status, answer };
  };
  return { call, queries };
}
const LIST = "GET /offices/:officeId/chat/threads", READ = "POST /offices/:officeId/chat/read";

test("chat threads need a session and an office membership before anything is read or written", async () => {
  for (const [session, member, status] of [[null, true, 401], [{ username: "eve" }, false, 403]] as const) {
    const h = harness(session, member);
    assert.equal((await h.call(LIST)).status, status);
    assert.equal((await h.call(READ, { thread: "office", lastReadId: "1" })).status, status);
    assert.equal(h.queries.length, 0);
  }
});

test("a read mark is checked first and always belongs to the person of the session", async () => {
  const h = harness({ username: "alice" }, true);
  assert.equal((await h.call(READ, { thread: "nearby", lastReadId: "1" })).status, 400);
  assert.equal(h.queries.length, 0);
  assert.equal((await h.call(READ, { thread: "dm:bob", lastReadId: "7", username: "bob" })).status, 204);
  assert.deepEqual(h.queries[0]!.values, ["office", "alice", "dm:bob", "7"]);
  assert.deepEqual(await h.call(LIST), { status: 200, answer: { threads: [{ thread: "office", unread: 0 }] } });
});
