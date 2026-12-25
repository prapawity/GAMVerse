import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import test, { after } from "node:test";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "./testDatabase.js";

const START_TIMEOUT_MS = 30_000;
const testDatabase = SKIP_WITHOUT_DATABASE ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("./db.js");
after(async () => { await closeDatabase(); await testDatabase?.remove(); });

const freePort = () => new Promise<number>((resolve) => {
  const probe = createServer().listen(0, "127.0.0.1", () => { const { port } = probe.address() as { port: number }; probe.close(() => resolve(port)); });
});

/** Starts the real API process against the test database, returns how /health/ready answers, and runs a check while it is up. */
async function startApi(whileUp: (url: string, output: () => string) => Promise<void> = async () => {}) {
  const port = await freePort();
  const api = spawn(process.execPath, [...process.execArgv, "src/entrypoints/api.ts"], { env: { ...process.env, API_PORT: String(port), NODE_ENV: "test" }, stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  api.stdout.on("data", (data) => { output += data; });
  api.stderr.on("data", (data) => { output += data; });
  const started = Date.now();
  try {
    while (Date.now() - started < START_TIMEOUT_MS && api.exitCode === null && !output.includes("startup.failed")) {
      const url = `http://127.0.0.1:${port}`;
      const status = await fetch(`${url}/health/ready`).then((answer) => answer.status, () => 0);
      if (status) { await whileUp(url, () => output); return { status, output }; }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return { status: 0, output };
  } finally { api.kill(); }
}

test("accounts and offices nobody used for 31 or 400 days stay, also when the API starts", { skip: SKIP_WITHOUT_DATABASE }, async () => {
  await initializeDatabase();
  // The case that also kept the API from starting: the owner is away and the oldest admin is suspended.
  await database!.query(`INSERT INTO app_users(username, password_salt, password_hash, last_active_at, suspended_at) VALUES
    ('owner', 'x', 'x', now() - interval '31 days', NULL), ('first', 'x', 'x', now() - interval '80 days', now() - interval '80 days'),
    ('second', 'x', 'x', now(), NULL), ('longgone', 'x', 'x', now() - interval '400 days', NULL)`);
  const office = (await database!.query<{ id: string }>("INSERT INTO app_offices(name, owner_username, last_activity_at) VALUES ('Quiet office', 'owner', now() - interval '400 days') RETURNING id")).rows[0]!.id;
  await database!.query("INSERT INTO app_office_memberships(office_id, username, role, joined_at) VALUES ($1, 'first', 'admin', now() - interval '90 days'), ($1, 'second', 'admin', now() - interval '80 days')", [office]);
  await database!.query("INSERT INTO app_office_map_layouts(office_id, config) VALUES ($1, '{}')", [office]);
  await database!.query("INSERT INTO app_office_props(office_id, props) VALUES ($1, '[{\"id\":\"chair\"}]')", [office]);

  const api = await startApi();
  assert.equal(api.status, 200, api.output);
  const { runHousekeeping } = await import("./housekeeping.js");
  await runHousekeeping();

  const rows = async (table: string) => Number((await database!.query<{ count: string }>(`SELECT count(*) FROM ${table}`)).rows[0]!.count);
  assert.deepEqual([await rows("app_users"), await rows("app_offices"), await rows("app_office_map_layouts"), await rows("app_office_props")], [4, 1, 1, 1]);
  // A name in use can never be taken over, together with the direct messages of its first person.
  const { registerAccount } = await import("../auth/service.js");
  assert.deepEqual(await registerAccount("longgone", "correct-horse-1"), { error: "This sign-in name is not free. Try longgone2.", suggestion: "longgone2" });
});

test("the running API schedules the clean-up after it listens, and its cookies last as long as a session can", { skip: SKIP_WITHOUT_DATABASE }, async () => {
  const cookieDays = (answer: Response) => Number(/Max-Age=(\d+)/.exec(answer.headers.get("set-cookie") ?? "")?.[1]) / 86_400;
  const api = await startApi(async (url, output) => {
    for (let i = 0; i < 50 && !output().includes("housekeeping.scheduled"); i++) await new Promise((resolve) => setTimeout(resolve, 100));
    assert.ok(output().indexOf("service.listening") >= 0 && output().indexOf("housekeeping.scheduled") > output().indexOf("service.listening"), output());
    const post = (path: string) => fetch(url + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "cookie-person", password: "correct-horse-1" }) });
    const registered = await post("/auth/register"), signedIn = await post("/auth/login");
    assert.deepEqual([registered.status, signedIn.status], [201, 200]);
    const me = await fetch(`${url}/auth/me`, { headers: { cookie: signedIn.headers.get("set-cookie")!.split(";")[0]! } });
    assert.deepEqual([cookieDays(registered), cookieDays(signedIn), cookieDays(me)], [90, 90, 90]);
    assert.equal((await fetch(`${url}/auth/me`)).status, 401);
  });
  assert.equal(api.status, 200, api.output);
});

test("the clean-up removes ended sessions, two-year-old audit rows and offices deleted 30 days ago, nothing else", { skip: SKIP_WITHOUT_DATABASE }, async () => {
  await initializeDatabase();
  const { runHousekeeping } = await import("./housekeeping.js");
  await database!.query("INSERT INTO app_users(username, password_salt, password_hash) VALUES ('keeper', 'x', 'x')");
  await database!.query("INSERT INTO app_sessions(username, token_hash, expires_at) VALUES ('keeper', repeat('a', 64), now() - interval '1 hour'), ('keeper', repeat('b', 64), now() + interval '1 day')");
  await database!.query("INSERT INTO app_offices(name, owner_username, archived_at, purge_after) VALUES ('Purge', 'keeper', now() - interval '31 days', now() - interval '1 day'), ('Undo', 'keeper', now(), now() + interval '30 days'), ('By hand', 'keeper', now() - interval '900 days', NULL)");
  await database!.query("INSERT INTO app_maintainer_audit(actor_username, action, target_type, target_id, occurred_at) VALUES ('boss', 'account.suspended', 'account', 'old', now() - interval '25 months'), ('boss', 'account.suspended', 'account', 'recent', now() - interval '23 months')");
  // Many newer rows must not push an important one out.
  await database!.query("INSERT INTO app_maintainer_audit(actor_username, action, target_type, target_id) SELECT 'nobody', 'office_invite.issued', 'office', i::text FROM generate_series(1, 10050) i");
  const { recordAuditEvent } = await import("./audit.js");
  await recordAuditEvent(database!, { actorUsername: "nobody", action: "office_invite.issued", targetType: "office", targetId: "last" });
  await runHousekeeping();
  const list = async (sql: string) => (await database!.query<{ value: string }>(sql)).rows.map((row) => row.value);
  assert.deepEqual(await list("SELECT left(token_hash, 1) AS value FROM app_sessions WHERE username = 'keeper'"), ["b"]);
  assert.deepEqual(await list("SELECT name AS value FROM app_offices WHERE owner_username = 'keeper' ORDER BY name"), ["By hand", "Undo"]);
  assert.deepEqual(await list("SELECT target_id AS value FROM app_maintainer_audit WHERE action = 'account.suspended'"), ["recent"]);
});
