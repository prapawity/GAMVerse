import assert from "node:assert/strict";
import test from "node:test";
import { DELETED_OFFICE_UNDO_DAYS } from "@gammyverse/shared";
import { FIRST_RUN_DELAY_MS, HOUSEKEEPING_INTERVAL_MS, HOUSEKEEPING_JOBS, runHousekeeping, startHousekeeping } from "./housekeeping.js";

test("the clean-up never deletes an account, and an office only after a person deleted it", async () => {
  const statements: string[] = [];
  await runHousekeeping({ query: async (sql: string) => { statements.push(sql); return { rows: [], rowCount: 0 }; } } as never);
  assert.equal(statements.length, HOUSEKEEPING_JOBS.length);
  assert.equal(statements.some((sql) => /app_users/i.test(sql)), false, "accounts are never cleaned up");
  assert.equal(statements.some((sql) => /last_activity_at|last_active_at/i.test(sql)), false, "being unused is no reason to delete");
  const offices = statements.filter((sql) => /DELETE FROM app_offices\b/i.test(sql));
  assert.equal(offices.length, 1);
  assert.match(offices[0]!, /archived_at IS NOT NULL AND purge_after < now\(\)/);
  assert.ok(DELETED_OFFICE_UNDO_DAYS >= 30);
});

test("the clean-up runs a minute after the start and then every hour", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  let runs = 0;
  startHousekeeping(async () => { runs += 1; });
  assert.equal(runs, 0, "not during the start");
  t.mock.timers.tick(FIRST_RUN_DELAY_MS);
  assert.equal(runs, 1);
  t.mock.timers.tick(3 * HOUSEKEEPING_INTERVAL_MS);
  assert.equal(runs, 4);
});

test("a failing job stops neither the other jobs nor the server", async () => {
  const ran: string[] = [];
  await runHousekeeping({ query: async () => ({ rows: [], rowCount: 0 }) } as never, [
    { name: "broken", run: async () => { throw new Error("database is away"); } },
    { name: "next", run: async () => { ran.push("next"); return 1; } },
  ]);
  assert.deepEqual(ran, ["next"]);
});
