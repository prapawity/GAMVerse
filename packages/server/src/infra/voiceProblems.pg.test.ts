import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "./testDatabase.js";

const testDatabase = SKIP_WITHOUT_DATABASE ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("./db.js");
const { countVoiceProblems, storeVoiceProblem } = await import("./voiceProblems.js");
after(async () => { await closeDatabase(); await testDatabase?.remove(); });

test("the maintainer sees how many people had no voice in the last 24 hours, and how many of them were blocked", { skip: SKIP_WITHOUT_DATABASE }, async () => {
  await initializeDatabase();
  assert.deepEqual(await countVoiceProblems(), { people: 0, blocked: 0 });
  await storeVoiceProblem({ reason: "blocked", way: null, browser: "chrome" }, true);
  await storeVoiceProblem({ reason: "no-sound", way: "tcp", browser: "edge" }, true);
  await storeVoiceProblem({ reason: "blocked", way: null, browser: "edge" }, false);
  assert.deepEqual(await countVoiceProblems(), { people: 2, blocked: 2 });
  await database!.query("UPDATE app_runtime_diagnostics SET occurred_at = now() - interval '25 hours' WHERE metrics->>'browser' = 'chrome'");
  await database!.query("INSERT INTO app_runtime_diagnostics(source, code) VALUES ('browser', 'media_error')");
  assert.deepEqual(await countVoiceProblems(), { people: 1, blocked: 1 });
  const { rows } = await database!.query("SELECT DISTINCT office_id, jsonb_object_keys(metrics) AS key FROM app_runtime_diagnostics WHERE metrics ? 'reason' ORDER BY key");
  assert.deepEqual(rows.map(row => row.key), ["browser", "first", "reason", "way"]); assert.ok(rows.every(row => row.office_id === null));
});
