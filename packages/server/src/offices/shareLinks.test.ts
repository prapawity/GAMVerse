import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "pg";
import { OfficeShareLinks } from "./shareLinks.js";

const OFFICE_ID = "00000000-0000-4000-8000-000000000001";
const OTHER_OFFICE_ID = "00000000-0000-4000-8000-000000000002";
const CREATED_AT = new Date("2026-12-27T10:00:00Z");
const EXPIRES_AT = new Date("2027-01-03T10:00:00Z");

function storage() {
  const calls: string[] = [];
  let released = false;
  const client = {
    async query(sql: string, values: unknown[] = []) {
      calls.push(sql);
      if (sql.includes("FOR UPDATE OF offices")) {
        assert.match(sql, /users\.suspended_at IS NULL/);
        assert.match(sql, /offices\.archived_at IS NULL/);
        assert.match(sql, /users\.is_maintainer OR offices\.owner_username = users\.username OR members\.role = 'admin'/);
        const authorized = values[0] === OFFICE_ID && values[1] === "owner";
        return { rowCount: authorized ? 1 : 0, rows: authorized ? [{}] : [] };
      }
      if (sql.includes("FROM app_office_share_links")) {
        assert.deepEqual(values, [OFFICE_ID]);
        assert.match(sql, /UNION ALL/);
        const [many, once] = sql.split("UNION ALL");
        assert.match(many!, /office_id = \$1 AND revoked_at IS NULL AND expires_at > now\(\)/);
        assert.match(once!, /office_id = \$1 AND invited_username IS NULL AND accepted_at IS NULL/);
        assert.match(once!, /revoked_at IS NULL AND expires_at > now\(\)/);
        assert.doesNotMatch(sql, /token|hash/);
        return { rows: ["many", "once"].map((kind, index) => ({
          id: String(index + 1), kind, created_at: CREATED_AT, expires_at: EXPIRES_AT,
          token: "must-never-be-returned", token_hash: "must-never-be-returned",
        })) };
      }
      return { rows: [] };
    },
    release() { released = true; },
  };
  return { links: new OfficeShareLinks({ connect: async () => client } as unknown as Pool), calls, released: () => released };
}

test("open link list includes both kinds and exposes only metadata", async () => {
  const store = storage();
  assert.deepEqual(await store.links.list("owner", OFFICE_ID), ["many", "once"].map((kind, index) => ({
    id: String(index + 1), kind, createdAt: CREATED_AT.toISOString(), expiresAt: EXPIRES_AT.toISOString(),
  })));
  assert.equal(store.released(), true);
  assert.equal(store.calls.at(-1), "COMMIT");
});

for (const [actor, office] of [["member", OFFICE_ID], ["owner", OTHER_OFFICE_ID]]) {
  test(`link metadata refuses ${actor} in ${office} before reading links`, async () => {
    const store = storage();
    await assert.rejects(store.links.list(actor!, office!), /access denied/);
    assert.equal(store.calls.some(sql => sql.includes("FROM app_office_share_links")), false);
    assert.equal(store.calls.at(-1), "ROLLBACK");
    assert.equal(store.released(), true);
  });
}

function revocationStorage() {
  const links = [
    { kind: "once", id: "same-id", office: OFFICE_ID, addressed: false, revoked: false },
    { kind: "many", id: "same-id", office: OFFICE_ID, addressed: false, revoked: false },
    { kind: "once", id: "other-office", office: OTHER_OFFICE_ID, addressed: false, revoked: false },
    { kind: "once", id: "addressed", office: OFFICE_ID, addressed: true, revoked: false },
  ];
  const client = {
    async query(sql: string, values: unknown[] = []) {
      if (sql.includes("FOR UPDATE OF offices")) {
        const authorized = values[0] === OFFICE_ID && ["owner", "admin", "maintainer"].includes(String(values[1]));
        return { rowCount: authorized ? 1 : 0, rows: authorized ? [{}] : [] };
      }
      if (sql.startsWith("UPDATE app_office_")) {
        assert.match(sql, /WHERE office_id = \$1 AND id = \$2/);
        const kind = sql.startsWith("UPDATE app_office_invites") ? "once" : "many";
        if (kind === "once") assert.match(sql, /invited_username IS NULL/);
        for (const link of links) {
          if (link.kind === kind && link.office === values[0] && link.id === values[1] && !link.addressed) link.revoked = true;
        }
      }
      return { rows: [] };
    },
    release() {},
  };
  return { links, store: new OfficeShareLinks({ connect: async () => client } as unknown as Pool) };
}

for (const kind of ["once", "many"] as const) {
  for (const actor of ["owner", "admin", "maintainer"]) {
    test(`${actor} closes only the requested ${kind} link when ids match`, async () => {
      const { store, links } = revocationStorage();
      await store.revoke(actor, OFFICE_ID, "same-id", kind);
      assert.deepEqual(links.map(link => link.revoked), [kind === "once", kind === "many", false, false]);
    });
  }
  test(`closing a ${kind} link refuses a plain member and an unrelated office`, async () => {
    const { store, links } = revocationStorage();
    await assert.rejects(store.revoke("member", OFFICE_ID, "same-id", kind), /access denied/);
    await assert.rejects(store.revoke("owner", OTHER_OFFICE_ID, "same-id", kind), /access denied/);
    await store.revoke("owner", OFFICE_ID, "other-office", kind);
    assert.equal(links.some(link => link.revoked), false);
  });
}

test("legacy deletion closes a many-person link and a one-person deletion leaves addressed invitations alone", async () => {
  const { store, links } = revocationStorage();
  await store.revoke("owner", OFFICE_ID, "same-id");
  await store.revoke("owner", OFFICE_ID, "addressed", "once");
  assert.deepEqual(links.map(link => link.revoked), [false, true, false, false]);
});
