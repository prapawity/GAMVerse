import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "pg";
import { generateVillage } from "@gammyverse/shared";
import { saveOfficeMapLayout, saveOfficeProps } from "./repository.js";

/** Every design finds a place for everything it draws. */
const MAX_LEFT_OUT = 0;

/** Keeps what is saved, as the two tables would. */
function officeStore() {
  const saved: { map: unknown; props: unknown[] } = { map: null, props: [] };
  const query = async (sql: string, values: unknown[] = []): Promise<{ rows: unknown[]; rowCount: number }> => {
    const json = values.find((value): value is string => typeof value === "string" && value.startsWith(sql.includes("app_office_props") ? "[" : "{"));
    if (/app_office_memberships|app_offices/.test(sql) && sql.trimStart().startsWith("SELECT")) return { rows: [{ role: "owner", username: "mali" }], rowCount: 1 };
    if (sql.startsWith("SELECT config ")) return { rows: saved.map ? [{ config: saved.map }] : [], rowCount: 1 };
    if (sql.startsWith("SELECT props")) return { rows: [{ props: saved.props, config_version: 1 }], rowCount: 1 };
    if (sql.startsWith("UPDATE app_office_props") && json) { saved.props = JSON.parse(json) as unknown[]; return { rows: [{ props: saved.props, config_version: 2 }], rowCount: 1 }; }
    if (/^(INSERT INTO|UPDATE) app_office_map_layouts/.test(sql)) { if (json) saved.map = JSON.parse(json); return { rows: [{ config: saved.map, config_version: 2 }], rowCount: 1 }; }
    if (sql.includes("app_office_map_layouts")) return { rows: [{ config: saved.map ?? {}, config_version: 1 }], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  };
  const store = { query, connect: async () => ({ query, release: () => {} }) } as unknown as Pool;
  return { store, role: async () => "owner" as const };
}

test("the server accepts the generated village of every company size as it is", async () => {
  for (const [teamCount, peoplePerTeam, seed] of [[1, 4, 1], [4, 8, 7], [8, 8, 7], [10, 10, 3], [20, 10, 7], [20, 50, 7]] as const) {
    const { layout, leftOut } = generateVillage({ teamCount, peoplePerTeam, seed }), dependencies = officeStore(), size = `${teamCount} × ${peoplePerTeam}`;
    await assert.doesNotReject(saveOfficeMapLayout("mali", false, "office", { configVersion: 1, layout }, dependencies), size);
    const saved = await saveOfficeProps("mali", "office", { configVersion: 1, props: layout.props }, false, dependencies);
    assert.equal(saved.props.length, layout.props.length, size);
    assert.ok(leftOut.length <= layout.props.length * MAX_LEFT_OUT, `${size}: ${leftOut.join("; ")}`);
  }
});
