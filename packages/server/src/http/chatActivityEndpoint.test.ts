import assert from "node:assert/strict";
import test from "node:test";
import { ChatHistoryAuthorizationError } from "../offices/chatRepository.js";
import { registerChatActivityEndpoint } from "./chatActivityEndpoint.js";
import type { HttpRequest, HttpResponse } from "./middleware.js";

function fixture(session: { username: string } | null = { username: "alice" }, denied = false) {
  let handle!: (request: HttpRequest, response: HttpResponse) => Promise<void>;
  const calls: unknown[][] = [], headers = new Map<string, string>();
  registerChatActivityEndpoint({ get: (path, action) => { assert.equal(path, "/offices/:officeId/chat/activity"); handle = action; } }, {
    session: async () => session,
    list: async (...args) => { calls.push(args); if (denied) throw new ChatHistoryAuthorizationError("denied"); return []; },
  });
  return { calls, headers, async call() {
    let status = 200, body: unknown;
    const response = { setHeader: (key: string, value: string) => headers.set(key, value), status(code: number) { status = code; return this; }, json(value: unknown) { body = value; } } as unknown as HttpResponse;
    await handle({ params: { officeId: "office" }, query: { username: "victim" }, body: { username: "victim" } } as unknown as HttpRequest, response);
    return { status, body };
  } };
}

test("activity endpoint authenticates and only derives requester identity from the session", async () => {
  const anonymous = fixture(null);
  assert.equal((await anonymous.call()).status, 401);
  assert.deepEqual(anonymous.calls, []);
  const member = fixture();
  assert.deepEqual(await member.call(), { status: 200, body: { messages: [] } });
  assert.deepEqual(member.calls, [["alice", "office"]]);
  assert.equal(member.headers.get("Cache-Control"), "no-store");
});

test("a removed member receives no activity metadata", async () => {
  const removed = fixture({ username: "alice" }, true);
  assert.deepEqual(await removed.call(), { status: 403, body: { error: "Chat access denied." } });
});
