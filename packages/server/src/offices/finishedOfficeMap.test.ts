import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "pg";
import { readFinishedOfficeMap, FINISHED_MAP_VERSIONS_SQL } from "./finishedOfficeMap.js";

const OFFICE_ID = "12345678-1234-1234-1234-123456789abc";
function storage(found = true, fail = false) {
  const queries: string[] = [];
  let released = false;
  const client = {
    async query(sql: string, params?: unknown[]) {
      queries.push(sql);
      if (params) assert.deepEqual(params, [OFFICE_ID]);
      if (sql === FINISHED_MAP_VERSIONS_SQL) return { rows: found ? [
        { config_version: 7, props_version: 9, desks_version: 3, layout_kind: "village" },
      ] : [] };
      if (sql.includes("SELECT maps.config")) {
        if (fail) throw new Error("snapshot failed");
        return { rows: [{ config: { layout: { props: [] } }, config_version: 7, desks_version: 3, office_props: [], layout_kind: "village" }] };
      }
      return { rows: [] };
    },
    release() { released = true; },
  };
  const store = { connect: async () => client } as unknown as Pool;
  return { store, queries, released: () => released };
}

test("finished map reads map, furniture and desk counters in the same read-only snapshot", async () => {
  const fixture = storage();
  const map = await readFinishedOfficeMap(fixture.store, OFFICE_ID);
  assert.equal(fixture.queries[0], "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  assert.equal(fixture.queries.at(-1), "COMMIT");
  assert.equal(fixture.released(), true);
  assert.deepEqual([map?.configVersion, map?.propsVersion, map?.desksVersion, map?.layoutKind], [7, 9, 3, "village"]);
  assert.equal(map?.map.desksVersion, 10);
});

test("missing or failed snapshots release their connection and never publish fallback geometry", async () => {
  const missing = storage(false);
  assert.equal(await readFinishedOfficeMap(missing.store, OFFICE_ID), null);
  assert.equal(missing.released(), true);
  const failed = storage(true, true);
  await assert.rejects(readFinishedOfficeMap(failed.store, OFFICE_ID), /snapshot failed/);
  assert.equal(failed.queries.at(-1), "ROLLBACK");
  assert.equal(failed.released(), true);
});
