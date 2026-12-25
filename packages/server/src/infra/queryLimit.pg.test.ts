import assert from "node:assert/strict";
import { connect, createServer, type Socket } from "node:net";
import test, { after } from "node:test";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "./testDatabase.js";

const skip = SKIP_WITHOUT_DATABASE;
const testDatabase = skip ? null : await createTestDatabase();
/** Stands between the server and PostgreSQL. While it is silent, the line stays open and nothing passes, as after a lost machine. */
const lines = new Set<Socket>();
let silent = false;
const between = createServer(near => {
  const real = new URL(testDatabase!.url), far = connect(Number(real.port), real.hostname);
  for (const [from, to] of [[near, far], [far, near]] as const) {
    lines.add(from);
    from.on("data", data => { if (!silent) to.write(data); });
    from.on("error", () => {});
    from.on("close", () => { lines.delete(from); to.destroy(); });
  }
});
if (testDatabase) {
  await new Promise<void>(resolve => between.listen(0, "127.0.0.1", resolve));
  const address = new URL(testDatabase.url);
  address.port = String((between.address() as { port: number }).port);
  process.env.DATABASE_URL = address.href;
}
const { closeDatabase, database, QUERY_LIMIT_MS } = await import("./db.js");
after(async () => { await closeDatabase(); between.close(); for (const line of lines) line.destroy(); await testDatabase?.remove(); });

test("a query on a dead connection ends within its limit, and the next one works on a new connection", { skip, timeout: 30_000 }, async () => {
  const client = await database!.connect();
  await client.query("BEGIN");
  await database!.query("SELECT 1");
  silent = true;
  const beganAtMs = performance.now();
  await Promise.all([
    assert.rejects(database!.query("SELECT 1"), /timeout/i),
    assert.rejects(client.query("SELECT 1"), /timeout/i).then(() => client.release()),
  ]);
  assert.ok(performance.now() - beganAtMs < QUERY_LIMIT_MS + 2_000);
  silent = false;
  const againAtMs = performance.now();
  for (let index = 0; index < 4; index += 1) assert.equal((await database!.query("SELECT 1 AS one")).rows[0].one, 1);
  assert.ok(performance.now() - againAtMs < 2_000, "no query waits behind the dead one");
});
