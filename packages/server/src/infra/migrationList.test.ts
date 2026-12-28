import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { USER_STATUSES } from "@gammyverse/shared";

/** Two branches once took the same numbers. These two files run no more; 025 and 026 do their work. */
const REPLACED = ["023_office_user_availability.sql", "024_office_desks.sql"];

const MIGRATIONS = [...readFileSync(new URL("./db.ts", import.meta.url), "utf8").matchAll(/\{ version: (\d+), file: "([^"]+)" \}/g)].map(([, version, file]) => ({ version: Number(version), file: file! }));

test("the availability constraint preserves every shared status including restroom and back soon", () => {
  const sql = readFileSync(new URL("../../migrations/053_back_soon_availability.sql", import.meta.url), "utf8");
  const values = [...sql.matchAll(/'([^']+)'/g)].map(([, status]) => status);
  assert.deepEqual(values, [...USER_STATUSES]);
});

// A number that is recorded already is skipped, so the second of two files with one number would never run, without a word.
test("every migration has a number of its own, which is the number of its file, and every file is in the list", () => {
  assert.ok(MIGRATIONS.length >= 46, "the list was found");
  assert.deepEqual(MIGRATIONS.map(({ version }) => version), [...new Set(MIGRATIONS.map(({ version }) => version))].sort((a, b) => a - b), "no number twice, in rising order");
  for (const { version, file } of MIGRATIONS) assert.equal(file.slice(0, 4), `${String(version).padStart(3, "0")}_`, file);
  assert.deepEqual(MIGRATIONS.map(({ file }) => file).sort(), readdirSync(new URL("../../migrations/", import.meta.url)).filter((file) => file.endsWith(".sql") && !REPLACED.includes(file)).sort());
});
