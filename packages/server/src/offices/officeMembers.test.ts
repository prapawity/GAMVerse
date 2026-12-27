import assert from "node:assert/strict";
import test, { after } from "node:test";

// Every query is replaced below. No PostgreSQL connection is opened.
process.env.PGDATABASE = "office-members-test";
const { database } = await import("../infra/db.js");
const { getOfficeMembers } = await import("./repository.js");
assert.ok(database);
after(async () => { await database?.end(); });

const OFFICE_ID = "00000000-0000-4000-8000-000000000001";
const JOINED_AT = new Date("2026-12-27T00:00:00Z");

test("members include the owner's and members' display names and retain sign-in names", async t => {
  const queries: string[] = [];
  t.mock.method(database, "query", async (sql: string, values: unknown[]) => {
    queries.push(sql);
    assert.equal(values[0], OFFICE_ID);
    if (sql.includes("memberships.role AS membership_role")) return { rows: [{ owner_username: "owner", membership_role: "user" }] };
    if (sql.includes("FROM app_offices")) {
      assert.match(sql, /LEFT JOIN app_users/);
      assert.match(sql, /nickname/);
      assert.match(sql, /archived_at IS NULL/);
      return { rows: [{ name: "Office", owner_username: "owner", nickname: " สมชาย ใจดี " }] };
    }
    assert.match(sql, /LEFT JOIN app_users/);
    assert.match(sql, /nickname/);
    return { rows: [
      { username: "member", nickname: "มานี", role: "admin", joined_at: JOINED_AT },
      { username: "empty", nickname: "  ", role: "user", joined_at: JOINED_AT },
      { username: "no-name", nickname: null, role: "user", joined_at: JOINED_AT },
    ] };
  });
  const answer = await getOfficeMembers("member", OFFICE_ID);
  assert.equal(answer.office.role, "user");
  assert.deepEqual(answer.members, [
    { username: "owner", displayName: "สมชาย ใจดี", role: "owner", joinedAt: null },
    { username: "member", displayName: "มานี", role: "admin", joinedAt: JOINED_AT.toISOString() },
    { username: "empty", displayName: "empty", role: "user", joinedAt: JOINED_AT.toISOString() },
    { username: "no-name", displayName: "no-name", role: "user", joinedAt: JOINED_AT.toISOString() },
  ]);
  assert.equal(queries.length, 3);
});

test("a person outside the office is denied before any member names are read", async t => {
  const queries: string[] = [];
  t.mock.method(database, "query", async (sql: string, values: unknown[]) => {
    queries.push(sql);
    assert.deepEqual(values, [OFFICE_ID, "outsider"]);
    assert.match(sql, /memberships.role AS membership_role/);
    return { rows: [{ owner_username: "owner", membership_role: null }] };
  });
  await assert.rejects(getOfficeMembers("outsider", OFFICE_ID), /Office not found or access denied/);
  assert.equal(queries.length, 1);
});

test("maintainer access keeps former owner identity private and missing owner names fall back", async t => {
  let ownerUsername = "former:private-account";
  t.mock.method(database, "query", async (sql: string) => {
    if (sql.includes("memberships.role AS membership_role")) return { rows: [{ owner_username: ownerUsername, membership_role: null }] };
    if (sql.includes("FROM app_offices")) return { rows: [{ name: "Office", owner_username: ownerUsername, nickname: ownerUsername.startsWith("former:") ? "Private name" : null }] };
    return { rows: [] };
  });
  const answer = await getOfficeMembers("maintainer", OFFICE_ID, true);
  assert.equal(answer.office.role, "maintainer");
  assert.equal(answer.office.ownerUsername, "Former owner");
  assert.deepEqual(answer.members, [{ username: "Former owner", displayName: "Former owner", role: "owner", joinedAt: null }]);
  ownerUsername = "owner";
  assert.deepEqual((await getOfficeMembers("maintainer", OFFICE_ID, true)).members, [{ username: "owner", displayName: "owner", role: "owner", joinedAt: null }]);
});
