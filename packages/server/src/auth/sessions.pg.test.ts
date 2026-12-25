import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";

const skip = SKIP_WITHOUT_DATABASE;
const testDatabase = skip ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("../infra/db.js");
const { getSession, issueSession, loginAccount, registerAccount, setAccountSuspended, tokenHash } = await import("./service.js");
after(async () => { await closeDatabase(); await testDatabase?.remove(); });

test("using a session extends it; an ended, revoked or 90-day-old session is not brought back", { skip }, async () => {
  await initializeDatabase();
  await registerAccount("alice", "correct-horse-1");
  const session = async (created: string, expires: string) => {
    const { sessionToken } = await issueSession("alice", "user");
    await database!.query("UPDATE app_sessions SET created_at = now() - $2::interval, expires_at = now() + $3::interval WHERE token_hash = $1", [tokenHash(sessionToken), created, expires]);
    return sessionToken;
  };
  const daysLeft = async (token: string) => Math.round((await database!.query<{ days: number }>("SELECT extract(epoch FROM expires_at - now())::float8 / 86400 AS days FROM app_sessions WHERE token_hash = $1", [tokenHash(token)])).rows[0]!.days * 10) / 10;

  const used = await session("6 days", "1 day");
  assert.equal((await getSession(used))?.username, "alice");
  assert.equal(await daysLeft(used), 7);
  const old = await session("88 days", "1 hour");
  assert.equal((await getSession(old))?.username, "alice");
  assert.equal(await daysLeft(old), 2, "90 days after sign-in it ends for good");
  const ended = await session("8 days", "-1 minute");
  assert.equal(await getSession(ended), null);
  assert.ok(await daysLeft(ended) <= 0);
  const revoked = await session("6 days", "1 day");
  await database!.query("UPDATE app_sessions SET revoked_at = now() WHERE token_hash = $1", [tokenHash(revoked)]);
  assert.equal(await getSession(revoked), null);
  assert.equal(await daysLeft(revoked), 1);
});

test("a wrong name and a wrong password take equally long, and a suspension shows only with the right password", { skip }, async () => {
  await database!.query("UPDATE app_users SET is_maintainer = false");
  await registerAccount("suspended", "correct-horse-1");
  await registerAccount("google-only", "correct-horse-1");
  await database!.query("UPDATE app_users SET password_hash = NULL, password_salt = NULL WHERE username = 'google-only'");
  await setAccountSuspended("alice", "suspended", true);
  const time = async (username: string) => {
    const times: number[] = [];
    for (let i = 0; i < 7; i++) {
      const started = performance.now();
      assert.deepEqual(await loginAccount(username, "wrong-guess-1"), { error: "The sign-in name or the password is not right." });
      times.push(performance.now() - started);
    }
    return times.sort((a, b) => a - b)[3]!;
  };
  const known = await time("alice");
  for (const username of ["nobody-here", "google-only", "suspended"]) {
    const other = await time(username);
    assert.ok(other > known / 3, `${username} answered in ${other.toFixed(1)} ms, a known name in ${known.toFixed(1)} ms`);
  }
  assert.match((await loginAccount("suspended", "correct-horse-1") as { error: string }).error, /paused/);
});
