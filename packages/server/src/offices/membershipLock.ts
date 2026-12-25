import type { PoolClient } from "pg";

/**
 * Everything that changes who belongs to an office, or gives somebody a way in, takes these locks first and in this
 * order: map, office. Map saves use the same order. Two such changes then wait for each other instead of blocking each
 * other for good, and the later one reads the roles the earlier one left behind.
 */
export async function lockOfficeMembers(client: Pick<PoolClient, "query">, officeId: string) {
  await client.query("SELECT 1 FROM app_office_map_layouts WHERE office_id = $1 FOR UPDATE", [officeId]);
  await client.query("SELECT 1 FROM app_offices WHERE id = $1 FOR UPDATE", [officeId]);
}
