import type { PoolClient } from "pg";

/**
 * The shown name of whoever changed the map last: a map save keeps the state before it under the name of the person who
 * saves. An empty map is not kept (revisionStore.ts), so the newest kept state counts only when it is the one right before
 * the map of now. Otherwise nobody is named.
 */
export async function lastMapEditor(client: Pick<PoolClient, "query">, officeId: string): Promise<string | null> {
  const found = await client.query<{ name: string }>(
    `SELECT COALESCE(NULLIF(btrim(users.nickname), ''), users.username) AS name FROM app_users users
     WHERE users.username = (SELECT replaced_by FROM app_office_revisions WHERE office_id = $1 AND kind = 'map' AND NOT set_aside
       AND version = (SELECT config_version - 1 FROM app_office_map_layouts WHERE office_id = $1) ORDER BY id DESC LIMIT 1)`, [officeId]);
  return found.rows[0]?.name ?? null;
}
