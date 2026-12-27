import assert from "node:assert/strict";
import test from "node:test";
import { PlainError } from "./entry/plainRequest";
import { accountWords, CHANGE_KEYS } from "./maintainer/maintainerView";
import { sayer } from "./words/words";
import { serverTextIn } from "./words/serverText";
import { accessChanges, accountChangeIsDangerous, accountProblem, changeAccount, makeResetLink, keepAccountSelection, readCurrentAccount, type AccountChange, type MaintainerAccount } from "./maintainerAccountActions";

const bob: MaintainerAccount = { username: "bob", email: "b@example.com", lastActiveAt: null, suspendedAt: null, role: "user" };
const answering = (status: number, body: unknown, calls: string[] = []) => (async (url: string, init?: RequestInit) => { calls.push(`${init?.method} ${url} ${init?.body ?? ""}`); return Response.json(body, { status }); }) as typeof fetch;

test("every change names the person and says what they will notice", () => {
  for (const change of Object.keys(CHANGE_KEYS) as AccountChange[]) assert.match(accountWords(sayer("en"), change, "bob").question, /bob/, change);
  assert.match(accountWords(sayer("en"), "pause", "bob").question, /leaves all offices immediately.*cannot sign in until reactivated/);
  assert.match(accountWords(sayer("en"), "maintainer", "bob").question, /all accounts, offices and system settings.*must sign in again/);
  assert.match(accountWords(sayer("en"), "google", "bob").question, /All active sign-ins will end/);
  assert.equal(accountChangeIsDangerous("resume"), false);
  assert.equal(accountChangeIsDangerous("pause"), true);
  assert.deepEqual(accessChanges(bob), ["maintainer", "pause"]);
  assert.deepEqual(accessChanges({ ...bob, role: "maintainer", suspendedAt: "2026-01-01" }), ["user", "resume"]);
});

test("a change is sent once and its result is said", async () => {
  const calls: string[] = [];
  const paused = await changeAccount("", bob, "pause", answering(200, { suspendedAt: "2026-01-01" }, calls));
  assert.deepEqual([paused.account.suspendedAt, accountWords(sayer("en"), "pause", paused.account.username).done, paused.warning], ["2026-01-01", "Account bob suspended.", false]);
  assert.equal((await changeAccount("", bob, "maintainer", answering(200, { role: "maintainer" }, calls))).account.role, "maintainer");
  assert.equal((await changeAccount("", bob, "email", answering(200, {}, calls))).account.email, null);
  assert.deepEqual(calls, ['PATCH /api/maintainer/users/bob/suspension {"suspended":true}', 'PATCH /api/maintainer/users/bob/role {"role":"maintainer"}', "DELETE /api/maintainer/users/bob/email "]);
});

test("a stored change that an open office did not hear about is shown as stored, a refused one is not", async () => {
  const reason = "The account is paused, but an open office did not answer. This person may still be inside. To be sure, end the pause and pause the account again.";
  const half = await changeAccount("", bob, "pause", answering(503, { suspendedAt: "2026-01-01", error: reason }));
  assert.deepEqual([half.account.suspendedAt, half.reason, half.warning], ["2026-01-01", reason, true]);
  assert.match(serverTextIn("th", half.reason!), /พักบัญชีอีกครั้ง/);
  await assert.rejects(changeAccount("", bob, "pause", answering(503, { error: "This did not work. Try again." })), /did not work/);
  await assert.rejects(changeAccount("", bob, "maintainer", answering(400, { error: "Account not found." })), /Account not found/);
});

test("Google disconnection recognises a committed 503 and never guesses from an error sentence", async () => {
  const linked = { ...bob, googleLinked: true, googleEmail: "bob@example.com" };
  const error = "Google is disconnected, but an open office did not answer. This person may still be inside until they leave it.";
  const half = await changeAccount("", linked, "google", answering(503, { error, googleLinked: false }));
  assert.equal(half.warning, true);
  assert.equal(half.account.googleLinked, false);
  assert.equal(half.account.googleEmail, null);
  assert.equal(half.account.email, null);
  assert.match(serverTextIn("th", half.reason!), /เลิกเชื่อมกับ Google แล้ว/);
  await assert.rejects(changeAccount("", linked, "google", answering(503, { error })), PlainError);
  await assert.rejects(changeAccount("", linked, "email", answering(503, { googleLinked: false })), PlainError);
});

test("a refusal explains the next step, and an unanswered change asks for a fresh account", async () => {
  const reason = "That account has no password. Issue a password reset link before unlinking Google.";
  const refusal = await changeAccount("", bob, "google", answering(409, { error: reason })).catch(cause => accountProblem(cause, "change"));
  assert.ok("reason" in refusal && refusal.reason === reason);
  assert.match(serverTextIn("th", refusal.reason), /ตั้งรหัสผ่านก่อน/);
  assert.deepEqual(accountProblem(new PlainError("", { kind: "refused", status: 400, answer: { error: "Unknown internals" } }), "change"), { word: "maint.failed" });
  assert.deepEqual(accountProblem(new PlainError("", { kind: "signedOut" }), "change"), { word: "plain.signedOut" });
  for (const kind of ["offline", "away"] as const) {
    assert.deepEqual(accountProblem(new PlainError("", { kind }), "change"), { word: "account.checkChange", refresh: true });
    assert.deepEqual(accountProblem(new PlainError("", { kind }), "link"), { word: "account.checkLink" });
  }
});

test("only a returned reset path gives the maintainer a fresh link", async () => {
  const calls: string[] = [];
  assert.equal(await makeResetLink("", "a b", "https://example.test", answering(201, { resetPath: "/reset/fixture" }, calls)), "https://example.test/reset/fixture");
  assert.deepEqual(calls, ["POST /api/maintainer/users/a%20b/password-reset "]);
  for (const body of [{}, { resetPath: "//example.org" }]) {
    await assert.rejects(makeResetLink("", "a", "https://example.test", answering(201, body)), cause => accountProblem(cause, "link").word === "account.checkLink");
  }
});

test("a confirmed account stays selected outside its filter until closed, and a fresh result replaces it", () => {
  const updated = { ...bob, role: "maintainer" as const };
  assert.equal(keepAccountSelection(updated, []), updated);
  assert.equal(keepAccountSelection(updated, [bob]), bob);
  assert.equal(keepAccountSelection(null, [bob]), null);
});

test("a lost reply reads the exact username independently of the current filter and page", async () => {
  const current = { ...bob, suspendedAt: "2026-01-01" };
  const similar = { ...bob, username: "bobby" };
  const calls: string[] = [];
  assert.deepEqual(await readCurrentAccount("", bob.username, answering(200, { users: [similar, current], total: 2 }, calls)), current);
  assert.deepEqual(calls.map((call) => call.trim()), ["GET /api/maintainer/users?search=bob&page=1&pageSize=12"]);
  assert.equal(await readCurrentAccount("", bob.username, answering(200, { users: [similar], total: 1 })), null);
  assert.equal(await readCurrentAccount("", bob.username, answering(503, { error: "unavailable" })), null);
  assert.equal(await readCurrentAccount("", bob.username, async () => { throw new TypeError("offline"); }), null);
});
