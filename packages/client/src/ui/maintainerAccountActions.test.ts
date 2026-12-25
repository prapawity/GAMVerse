import assert from "node:assert/strict";
import test from "node:test";
import { accessChanges, ACCOUNT_CHANGES, changeAccount, type AccountChange, type MaintainerAccount } from "./maintainerAccountActions";

const bob: MaintainerAccount = { username: "bob", email: "b@example.com", lastActiveAt: null, suspendedAt: null, role: "user" };
const answering = (status: number, body: unknown, calls: string[] = []) => (async (url: string, init?: RequestInit) => { calls.push(`${init?.method} ${url} ${init?.body ?? ""}`); return Response.json(body, { status }); }) as typeof fetch;

test("every change names the person and says what they will notice", () => {
  for (const change of Object.keys(ACCOUNT_CHANGES) as AccountChange[]) assert.match(ACCOUNT_CHANGES[change].question("bob"), /bob.*\?/, change);
  assert.deepEqual(accessChanges(bob), ["maintainer", "pause"]);
  assert.deepEqual(accessChanges({ ...bob, role: "maintainer", suspendedAt: "2026-01-01" }), ["user", "resume"]);
});

test("a change is sent once and its result is said", async () => {
  const calls: string[] = [];
  const paused = await changeAccount("", bob, "pause", answering(200, { suspendedAt: "2026-01-01" }, calls));
  assert.deepEqual([paused.account.suspendedAt, paused.text, paused.warning], ["2026-01-01", "The account of bob is paused.", false]);
  assert.equal((await changeAccount("", bob, "maintainer", answering(200, { role: "maintainer" }, calls))).account.role, "maintainer");
  assert.equal((await changeAccount("", bob, "email", answering(200, {}, calls))).account.email, null);
  assert.deepEqual(calls, ['PATCH /api/maintainer/users/bob/suspension {"suspended":true}', 'PATCH /api/maintainer/users/bob/role {"role":"maintainer"}', "DELETE /api/maintainer/users/bob/email "]);
});

test("a stored change that an open office did not hear about is shown as stored, a refused one is not", async () => {
  const half = await changeAccount("", bob, "pause", answering(503, { suspendedAt: "2026-01-01", error: "The account is paused, but …" }));
  assert.deepEqual([half.account.suspendedAt, half.text, half.warning], ["2026-01-01", "The account is paused, but …", true]);
  await assert.rejects(changeAccount("", bob, "pause", answering(503, { error: "This did not work. Try again." })), /did not work/);
  await assert.rejects(changeAccount("", bob, "maintainer", answering(400, { error: "Account not found." })), /Account not found/);
});
