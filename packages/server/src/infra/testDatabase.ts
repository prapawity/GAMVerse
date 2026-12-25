import { randomBytes } from "node:crypto";
import { Client } from "pg";

/**
 * For tests that need a real PostgreSQL. Set GAMVERSE_TEST_DATABASE_URL to a server where the role may create databases
 * (for example postgres://postgres@127.0.0.1:5432/postgres); without it those tests are skipped. Every test file gets a
 * new empty database of its own and removes it again, so no existing data is ever touched.
 */
const serverUrl = process.env.GAMVERSE_TEST_DATABASE_URL;
export const SKIP_WITHOUT_DATABASE = serverUrl ? false : "needs GAMVERSE_TEST_DATABASE_URL";

async function asAdmin(sql: string) {
  const admin = new Client({ connectionString: serverUrl });
  await admin.connect();
  try { await admin.query(sql); } finally { await admin.end(); }
}

/** Call this before importing any module that uses infra/db.ts: that module reads the address once, when it loads. */
export async function createTestDatabase() {
  const name = `gamverse_test_${process.pid}_${randomBytes(4).toString("hex")}`;
  await asAdmin(`CREATE DATABASE ${name}`);
  const url = new URL(serverUrl!);
  url.pathname = `/${name}`;
  process.env.DATABASE_URL = url.href;
  return { url: url.href, remove: () => asAdmin(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`) };
}
