import { readRoomLayout, refurnishCampusStudios, showcaseOffset } from "@gammyverse/shared";
import { closeDatabase, database } from "../infra/db.js";

/**
 * One-off maintenance: refurnish every office's private desk studios with the office-unique studio variants
 * (shared campusStudioVariety.ts). Everything inside a studio is replaced; props outside studios are kept. Each office
 * gets a new props config version, so open editors reload instead of saving over it.
 *   tsx src/offices/refurnishStudios.ts            # every office
 *   tsx src/offices/refurnishStudios.ts <officeId>  # one office
 */
export async function refurnishOfficeStudios(officeId?: string): Promise<{ officeId: string; before: number; after: number }[]> {
  if (!database) throw new Error("Refurnishing studios requires PostgreSQL.");
  const offices = await database.query<{ office_id: string; config: unknown }>(
    officeId ? "SELECT office_id, config FROM app_office_map_layouts WHERE office_id = $1" : "SELECT office_id, config FROM app_office_map_layouts",
    officeId ? [officeId] : [],
  );
  const results: { officeId: string; before: number; after: number }[] = [];
  for (const row of offices.rows) {
    const layout = readRoomLayout(row.config);
    if (!layout.zones.some((zone) => zone.kind === "private")) continue;
    const client = await database.connect();
    try {
      await client.query("BEGIN");
      const current = await client.query<{ props: unknown }>("SELECT props FROM app_office_props WHERE office_id = $1 FOR UPDATE", [row.office_id]);
      const props = current.rows[0] ? readRoomLayout({ layout: { props: current.rows[0].props } }).props : layout.props;
      const refurnished = refurnishCampusStudios(layout, props, showcaseOffset(row.office_id));
      await client.query(
        `INSERT INTO app_office_props (office_id, props, config_version, updated_at) VALUES ($1, $2::jsonb, 2, now())
         ON CONFLICT (office_id) DO UPDATE SET props = EXCLUDED.props, config_version = app_office_props.config_version + 1, updated_at = now()`,
        [row.office_id, JSON.stringify(refurnished)],
      );
      await client.query("COMMIT");
      results.push({ officeId: row.office_id, before: props.length, after: refurnished.length });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  return results;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  refurnishOfficeStudios(process.argv[2])
    .then((results) => { for (const result of results) console.log(`${result.officeId}: ${result.before} -> ${result.after} props`); })
    .finally(() => closeDatabase());
}
