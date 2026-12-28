import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "pg";
import { DeskRepository } from "./deskRepository.js";
const OFFICE_ID = "00000000-0000-4000-8000-000000000001";
const DESK_ID = "00000000-0000-4000-8000-000000000002";
const USERNAME = "alice";
class DeskStorage {
  readonly calls: string[] = [];
  member = true;
  owner: string | null = null;
  givenVersion: unknown = null;
  /** The save of a map; a desk must leave it alone. */
  readonly mapVersion = 1;
  desksVersion = 0;
  released = false;
  config: unknown = { version: 1, layout: { zones: [{ id: "desk", kind: "private", name: "Desk", x: 2, z: 3, width: 4, depth: 4, color: "#ffffff" }] } };
  async query(sql: string, values: unknown[] = []) {
    this.calls.push(sql);
    if (sql.includes("SELECT 1 FROM app_offices")) {
      const allowed = this.member || values[2] === true;
      return { rows: allowed ? [{}] : [], rowCount: allowed ? 1 : 0 };
    }
    if (sql.startsWith("SELECT config")) return { rows: [{ config: this.config, config_version: this.mapVersion, desks_version: this.desksVersion }] };
    if (sql.startsWith("SELECT id,")) return { rows: [{ id: DESK_ID, office_id: OFFICE_ID, zone_id: "desk", owner_username: this.owner }] };
    if (sql.startsWith("SELECT audit.metadata")) return { rows: this.givenVersion === null ? [] : [{ given_version: this.givenVersion }] };
    if (sql.startsWith("UPDATE app_office_desks")) { this.owner = values[2] as string | null; this.givenVersion = null; }
    if (sql.startsWith("UPDATE app_office_map_layouts")) {
      this.config = JSON.parse(String(values[1])) as unknown;
      assert.doesNotMatch(sql, /[^s]_version = config_version|config_version = /, "a desk owner is no change of the map");
      this.desksVersion += 1;
      return { rows: [{ config: this.config, config_version: this.mapVersion, desks_version: this.desksVersion }] };
    }
    return { rows: [] };
  }
  repository() {
    const query = this.query.bind(this);
    return new DeskRepository({ connect: async () => ({ query, release: () => { this.released = true; } }) } as unknown as Pool);
  }
}
test("claim checks membership after map lock and rejects outsider without changing ownership", async () => {
  const store = new DeskStorage(); store.member = false;
  await assert.rejects(store.repository().change(USERNAME, OFFICE_ID, { deskId: DESK_ID }, true), /access denied/);
  assert.equal(store.owner, null);
  assert.equal(store.calls.some(sql => sql.startsWith("UPDATE")), false);
  assert.ok(store.calls.findIndex(sql => sql.includes("FOR UPDATE")) < store.calls.findIndex(sql => sql.includes("SELECT 1 FROM app_offices")));
  assert.ok(store.calls.includes("ROLLBACK"));
  assert.equal(store.released, true);
});
test("maintainers may inspect desks but only actual office members may claim them", async () => {
  const store = new DeskStorage();
  store.member = false;
  const visitor = await store.repository().list(USERNAME, OFFICE_ID, true);
  assert.equal(visitor.canClaimDesk, false);
  assert.equal(visitor.desks.length, 1);
  await assert.rejects(store.repository().change(USERNAME, OFFICE_ID, { deskId: DESK_ID }, true), /access denied/);
  assert.equal(store.owner, null);
  store.member = true;
  assert.equal((await store.repository().list(USERNAME, OFFICE_ID, true)).canClaimDesk, true);
  assert.equal((await store.repository().list(USERNAME, OFFICE_ID)).canClaimDesk, true);
  assert.equal((await store.repository().change(USERNAME, OFFICE_ID, { deskId: DESK_ID }, true)).desks[0]?.ownerUsername, USERNAME);
});
test("claim persists canonical owner and map revision; repeated claim is idempotent", async () => {
  const store = new DeskStorage();
  const first = await store.repository().change(USERNAME, OFFICE_ID, { deskId: DESK_ID }, true);
  assert.equal(first.desks[0]?.ownerUsername, USERNAME);
  assert.equal(first.configVersion, 2);
  const repeated = await store.repository().change(USERNAME, OFFICE_ID, { deskId: DESK_ID }, true);
  assert.equal(repeated.configVersion, first.configVersion);
});
test("another member cannot steal or release an owned desk", async () => {
  const store = new DeskStorage(); store.owner = "bob";
  await assert.rejects(store.repository().change(USERNAME, OFFICE_ID, { deskId: DESK_ID }, true), /already been claimed/);
  await assert.rejects(store.repository().change(USERNAME, OFFICE_ID, { deskId: DESK_ID }, false), /Only the desk owner/);
  assert.equal(store.owner, "bob");
  assert.equal(store.calls.some(sql => sql.startsWith("UPDATE")), false);
});
test("return lookup checks current membership and requires current desk owner", async () => {
  const store = new DeskStorage();
  await assert.rejects(store.repository().destination(USERNAME, OFFICE_ID, DESK_ID), /Claim this desk/);
  store.owner = USERNAME;
  const result = await store.repository().destination(USERNAME, OFFICE_ID, DESK_ID);
  assert.equal(result.zone.x, 2); assert.equal(result.zone.z, 3);
  store.member = false;
  await assert.rejects(store.repository().destination(USERNAME, OFFICE_ID, DESK_ID), /access denied/);
});

test("personal desk reads distinguish self claims from gifts and preserve a gift through an idempotent claim", async () => {
  const store = new DeskStorage(), desks = store.repository();
  const claimed = await desks.change(USERNAME, OFFICE_ID, { deskId: DESK_ID }, true);
  assert.equal(claimed.desks[0]?.givenVersion, null);
  store.givenVersion = 2;
  const gifted = await desks.list(USERNAME, OFFICE_ID);
  assert.equal(gifted.desks[0]?.givenVersion, 2);
  const idempotent = await desks.change(USERNAME, OFFICE_ID, { deskId: DESK_ID }, true);
  assert.equal(idempotent.desks[0]?.givenVersion, 2);
  assert.equal(idempotent.configVersion, gifted.configVersion);
  const query = store.calls.find(sql => sql.startsWith("SELECT audit.metadata"))!;
  assert.match(query, /audit\.occurred_at = desks\.updated_at/);
  assert.match(query, /audit\.target_id = desks\.id::text/);
  assert.match(query, /audit\.actor_username <> desks\.owner_username/);
  assert.match(query, /audit\.target_type = 'desk'.*audit\.action = 'desk\.assigned'/s);
  await desks.change(USERNAME, OFFICE_ID, { deskId: DESK_ID }, false);
  assert.equal((await desks.change(USERNAME, OFFICE_ID, { deskId: DESK_ID }, true)).desks[0]?.givenVersion, null);
});

test("gift provenance is personal and a denied reader never queries it", async () => {
  const store = new DeskStorage(); store.owner = USERNAME; store.givenVersion = 1;
  const other = await store.repository().list("bob", OFFICE_ID);
  assert.equal("givenVersion" in other.desks[0]!, false);
  assert.equal(store.calls.some(sql => sql.startsWith("SELECT audit.metadata")), false);
  store.member = false;
  await assert.rejects(store.repository().list(USERNAME, OFFICE_ID), /access denied/);
  assert.equal(store.calls.some(sql => sql.startsWith("SELECT audit.metadata")), false);
});
