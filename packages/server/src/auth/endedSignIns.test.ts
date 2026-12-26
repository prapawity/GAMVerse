import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import test, { afterEach, mock } from "node:test";

// Only the database answers are replaced; no connection is made.
process.env.PGDATABASE = "ended-sign-ins-test";
const { database } = await import("../infra/db.js");
const { onSignInsEnded } = await import("./endedSignIns.js");
const { changeAccountPassword, completePasswordReset, setInitialAccountPassword, revokeSession } = await import("./service.js");
assert.ok(database);

const SALT = "00".repeat(16);
const OLD_PASSWORD = "old-password-1";
const NEW_PASSWORD = "new-password-2";
const RESET_TOKEN = "t".repeat(40);
/** What the account code did, in order: the open connections may only be read again after the change is stored. */
let steps: string[] = [];

function answers(commitFails = false) {
  steps = [];
  onSignInsEnded(username => steps.push(`told ${username}`));
  const query = async (sql: string) => {
    if (sql === "COMMIT") { if (commitFails) throw new Error("database is gone"); steps.push("stored"); }
    if (sql.includes("FROM app_password_resets WHERE")) return { rows: [{ username: "ann" }] };
    if (sql.includes("password_salt AS salt")) return { rows: [{ username: "ann", salt: SALT, passwordHash: scryptSync(OLD_PASSWORD, SALT, 64).toString("hex"), isMaintainer: false }] };
    return { rows: [{ isMaintainer: false, characterId: null, nickname: null }] };
  };
  mock.method(database!, "query", query);
  mock.method(database!, "connect", async () => ({ query, release() {} }));
}
afterEach(() => { mock.restoreAll(); onSignInsEnded(() => {}); });

const CHANGES = {
  "a changed password": () => changeAccountPassword("ann", OLD_PASSWORD, NEW_PASSWORD),
  "a first password": () => setInitialAccountPassword("ann", NEW_PASSWORD),
  "a password reset by link": () => completePasswordReset(RESET_TOKEN, NEW_PASSWORD),
};

for (const [name, change] of Object.entries(CHANGES)) {
  test(`${name} tells the rooms after it is stored, and only then`, async () => {
    answers();
    assert.equal("error" in await change(), false);
    assert.deepEqual(steps, ["stored", "told ann"]);
    answers(true);
    await assert.rejects(change());
    assert.deepEqual(steps, [], "nothing was changed, so nobody is disconnected");
  });
}

test("a wrong current password ends nothing", async () => {
  answers();
  assert.ok("error" in await changeAccountPassword("ann", "not-the-password", NEW_PASSWORD));
  assert.deepEqual(steps, []);
});

test("normal sign-out tells rooms once after the exact token is revoked and ignores duplicate sign-outs", async () => {
  const calls: string[] = [];
  onSignInsEnded((username) => calls.push(`told ${username}`));
  let revoked = false;
  mock.method(database!, "query", async (sql: string, values: unknown[]) => {
    assert.match(sql, /UPDATE app_sessions/);
    assert.match(sql, /WHERE token_hash = \$1/);
    assert.match(sql, /AND revoked_at IS NULL RETURNING username/);
    assert.notEqual(values[0], "raw-token", "raw cookies never enter the query parameters");
    calls.push("stored");
    if (revoked) return { rows: [] };
    revoked = true;
    return { rows: [{ username: "ann" }] };
  });
  await revokeSession("raw-token");
  await revokeSession("raw-token");
  assert.deepEqual(calls, ["stored", "told ann", "stored"]);
  mock.restoreAll();
  onSignInsEnded((username) => calls.push(`told ${username}`));
  mock.method(database!, "query", async () => ({ rows: [] }));
  await revokeSession("unknown");
  await revokeSession(undefined);
  assert.equal(calls.length, 3, "unknown cookies have nobody to disconnect");
  mock.restoreAll();
  mock.method(database!, "query", async () => {
    throw new Error("database failed");
  });
  await assert.rejects(revokeSession("raw-token"), /database failed/);
  assert.equal(calls.length, 3, "a failed revoke never claims that it ended");
});
