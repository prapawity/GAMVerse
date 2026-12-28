import type { Pool } from "pg";
import { finishOfficeMap, type OfficeLayoutKind } from "@gammyverse/shared";
import { readOfficeMapProjection } from "./officeMapProjection.js";
import { ACTIVE_REVISION_LAYOUT_SQL } from "./village/revisionLayout.js";

export const FINISHED_MAP_VERSIONS_SQL = `SELECT COALESCE(maps.config_version, 1) AS config_version,
  COALESCE(maps.desks_version, 0) AS desks_version, COALESCE(props.config_version, 0) AS props_version,
  ${ACTIVE_REVISION_LAYOUT_SQL} AS layout_kind FROM app_offices offices
  LEFT JOIN app_office_map_layouts maps ON maps.office_id = offices.id
  LEFT JOIN app_office_props props ON props.office_id = offices.id
  WHERE offices.id = $1 AND offices.archived_at IS NULL`;

/** Versions and geometry must describe one committed database snapshot. This never writes or migrates. */
export async function readFinishedOfficeMap(store: Pool | null, officeId: string) {
  if (!store) throw new Error("Finished office maps require PostgreSQL.");
  const client = await store.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const { rows } = await client.query<{
      config_version: number; props_version: number; desks_version: number; layout_kind: OfficeLayoutKind;
    }>(FINISHED_MAP_VERSIONS_SQL, [officeId]);
    const row = rows[0];
    if (!row) { await client.query("COMMIT"); return null; }
    const { config } = await readOfficeMapProjection(client, officeId);
    const finished = finishOfficeMap(officeId, config, {
      configVersion: row.config_version, propsVersion: row.props_version,
      desksVersion: row.desks_version, layoutKind: row.layout_kind,
    });
    await client.query("COMMIT");
    return finished;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
