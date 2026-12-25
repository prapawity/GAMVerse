import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { ENTRY_REFUSAL } from "@gammyverse/shared";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";

const skip = SKIP_WITHOUT_DATABASE;
const testDatabase = skip ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("../infra/db.js");
const { getSession, loginAccount, registerAccount, setAccountPlatformRole, setAccountSuspended } = await import("./service.js");
const { endedSessionReason } = await import("./endedSession.js");
const { completePasswordReset, createPasswordResetLink, readPasswordResetLink } = await import("./passwordResets.js");
const PASSWORD = "correct-horse-1";
before(async () => { if (!skip) await initializeDatabase(); });
after(async () => { await closeDatabase(); await testDatabase?.remove(); });
type Failure = { error: string; reason?: string; suggestion?: string };

test("the ordinary sign-in lets the people who look after GAMVerse in, with their rights", { skip }, async () => {
  await registerAccount("keeper", PASSWORD);
  await registerAccount("second", PASSWORD);
  await setAccountPlatformRole("second", "keeper", "maintainer");
  const signedIn = await loginAccount("keeper", PASSWORD);
  assert.ok("sessionToken" in signedIn, JSON.stringify(signedIn));
  assert.equal(signedIn.user.role, "maintainer");
  assert.equal((await getSession(signedIn.sessionToken))?.role, "maintainer");
  assert.deepEqual(await loginAccount("keeper", "wrong-guess-1"), { error: "The sign-in name or the password is not right." });
});

test("a Thai name is saved as the name others see, and a taken sign-in name comes with a free one", { skip }, async () => {
  const somsri = await registerAccount("somsri", PASSWORD, "  สมศรี ใจดี ");
  assert.ok("sessionToken" in somsri);
  assert.deepEqual([somsri.user.username, somsri.user.nickname], ["somsri", "สมศรี ใจดี"]);
  assert.equal((await getSession(somsri.sessionToken))?.nickname, "สมศรี ใจดี");
  await registerAccount("somsri2", PASSWORD);
  const taken = await registerAccount("Somsri", PASSWORD, "Somsri J") as Failure;
  assert.equal(taken.suggestion, "somsri3");
  assert.match(taken.error, /somsri3/);
  assert.ok("sessionToken" in await registerAccount("somsri3", PASSWORD, null));
  assert.match((await registerAccount("other", PASSWORD, "x".repeat(33)) as Failure).error, /name/i);
});

test("a paused person learns it from the own session and from the right password, and nobody else does", { skip }, async () => {
  const paused = await registerAccount("paused", PASSWORD), left = await registerAccount("left", PASSWORD);
  assert.ok("sessionToken" in paused && "sessionToken" in left);
  await setAccountSuspended("keeper", "paused", true);
  assert.equal(await getSession(paused.sessionToken), null);
  assert.equal(await endedSessionReason(paused.sessionToken), ENTRY_REFUSAL.paused);
  await database!.query("UPDATE app_sessions SET revoked_at = now() WHERE username = 'left'");
  for (const token of [left.sessionToken, "made-up", undefined]) assert.equal(await endedSessionReason(token), null);
  assert.equal((await loginAccount("paused", PASSWORD) as Failure).reason, ENTRY_REFUSAL.paused);
  assert.deepEqual(await loginAccount("paused", "wrong-guess-1"), { error: "The sign-in name or the password is not right." });
});

test("a link for a new password can be looked at before typing, and says whose it is only while it works", { skip }, async () => {
  const link = await createPasswordResetLink("keeper", "somsri");
  assert.ok("token" in link);
  assert.deepEqual(await readPasswordResetLink(link.token), { username: "somsri" });
  assert.deepEqual(await readPasswordResetLink(link.token), { username: "somsri" }, "looking does not use it up");
  assert.deepEqual(await completePasswordReset(link.token, "new-horse-22"), { username: "somsri" });
  assert.equal(await readPasswordResetLink(link.token), null);
  const ended = await createPasswordResetLink("keeper", "somsri");
  assert.ok("token" in ended);
  await database!.query("UPDATE app_password_resets SET expires_at = now() - interval '1 minute' WHERE used_at IS NULL");
  for (const token of [ended.token, "a".repeat(43), "short", undefined]) assert.equal(await readPasswordResetLink(token), null);
  assert.ok("sessionToken" in await loginAccount("somsri", "new-horse-22"));
});
