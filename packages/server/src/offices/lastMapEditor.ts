import type { PoolClient } from "pg";

/** The shown name of whoever changed the map last: every map save keeps the state before it under the name of the person who saves. */
export async function lastMapEditor(client: Pick<PoolClient, "query">, officeId: string): Promise<string | null> {
  const found = await client.query<{ name: string }>(
    `SELECT COALESCE(NULLIF(btrim(users.nickname), ''), users.username) AS name FROM app_users users
     WHERE users.username = (SELECT replaced_by FROM app_office_revisions WHERE office_id = $1 AND kind = 'map' AND NOT set_aside ORDER BY id DESC LIMIT 1)`, [officeId]);
  return found.rows[0]?.name ?? null;
}
