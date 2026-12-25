import assert from "node:assert/strict";
import test from "node:test";
import type { HttpRequest, HttpResponse } from "../http/middleware.js";
import { memberRecheckEndpoint } from "./memberRecheckEndpoint.js";

const TOKEN = "service-token-0123456789-0123456789";
const OFFICE_ID = "12345678-1234-1234-1234-123456789abc";

async function call(body: unknown, token = TOKEN, recheck: (username: string, officeId?: string) => Promise<void> = async () => {}) {
  const calls: unknown[][] = [];
  let status = 200;
  const response = { sendStatus: (code: number) => { status = code; }, status: (code: number) => { status = code; return response; }, json() {} } as unknown as HttpResponse;
  const request = { header: () => token, body } as unknown as HttpRequest;
  await memberRecheckEndpoint(TOKEN, async (...args) => { calls.push(args); await recheck(...args); })(request, response);
  return { status, calls };
}

test("only the API may ask for a recheck, and nothing about the person is taken from the call", async () => {
  assert.deepEqual(await call({ username: "alice" }, "wrong"), { status: 401, calls: [] });
  assert.deepEqual(await call({ username: "alice", officeId: OFFICE_ID, role: "owner" }), { status: 204, calls: [["alice", OFFICE_ID]] });
  assert.deepEqual(await call({ username: "alice" }), { status: 204, calls: [["alice", undefined]] });
  for (const body of [{}, undefined, { username: "" }, { username: 5 }, { username: "alice", officeId: "x" }, { username: "alice", officeId: null }]) {
    assert.deepEqual(await call(body), { status: 400, calls: [] });
  }
});

test("a database error is reported, so the API tries again", async () => {
  assert.equal((await call({ username: "alice" }, TOKEN, async () => { throw new Error("database is away"); })).status, 503);
});
