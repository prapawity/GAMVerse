import { ACTIVE_REVISION_LAYOUT_SQL } from "./village/revisionLayout.js";
import type { PoolClient } from "pg";
import { DAILY_REVISION_DAYS } from "@gammyverse/shared";

export const REVISION_KINDS = ["props", "map"] as const;
export type RevisionKind = typeof REVISION_KINDS[number];
/** While people edit, the state is kept at least this often, and always before a large change. */
export const REVISION_INTERVAL_MINUTES = 5;
/** A save that adds, changes or removes this many items is a large change. */
export const LARGE_CHANGE_ITEMS = 10;
/** Kept: the newest ones, the first of every hour for two days and the first of every day for DAILY_REVISION_DAYS. The last two make sure that many quick saves cannot push the good state out. */
export const REVISIONS_KEPT = 50;
export const HOURLY_REVISION_DAYS = 2;

/** Copies are made inside PostgreSQL: a full office is about half a megabyte. */
const COPY: Record<RevisionKind, string> = {
  props: `SELECT office_id, 'props', config_version, props, jsonb_array_length(props), $2, ${ACTIVE_REVISION_LAYOUT_SQL} FROM app_office_props WHERE office_id = $1 AND jsonb_array_length(props) > 0`,
  // The furniture has versions of its own, so the copy inside the map document is left out.
  map: `SELECT office_id, 'map', config_version, config #- '{layout,props}', jsonb_array_length(config #> '{layout,zones}'), $2, ${ACTIVE_REVISION_LAYOUT_SQL} FROM app_office_map_layouts
    WHERE office_id = $1 AND jsonb_array_length(config #> '{layout,zones}') + jsonb_array_length(config #> '{layout,walls}') > 0`,
};

/** Keeps the stored furniture or map before it is replaced. Work that somebody set aside (keptWork.ts) does not count here. Call this inside the transaction that holds the row lock. */
export async function keepRevision(client: Pick<PoolClient, "query">, { officeId, kind, replacedBy, always }: { officeId: string; kind: RevisionKind; replacedBy: string; always: boolean }) {
  const kept = await client.query(
    `INSERT INTO app_office_revisions(office_id, kind, version, content, item_count, replaced_by, layout_kind) ${COPY[kind]}
     AND ($3::boolean OR NOT EXISTS (SELECT 1 FROM app_office_revisions recent WHERE recent.office_id = $1 AND recent.kind = '${kind}' AND recent.layout_kind = ${ACTIVE_REVISION_LAYOUT_SQL} AND NOT recent.set_aside AND recent.replaced_at > now() - $4 * interval '1 minute'))`,
    [officeId, replacedBy, always, REVISION_INTERVAL_MINUTES]);
  if (!kept.rowCount) return;
  const firstOf = (step: "hour" | "day", days: string) => `SELECT id FROM (SELECT DISTINCT ON (date_trunc('${step}', replaced_at)) id FROM app_office_revisions
    WHERE office_id = $1 AND kind = $2 AND layout_kind = ${ACTIVE_REVISION_LAYOUT_SQL} AND NOT set_aside AND replaced_at > now() - ${days} * interval '1 day' ORDER BY date_trunc('${step}', replaced_at), id) firsts`;
  await client.query(
    `DELETE FROM app_office_revisions WHERE office_id = $1 AND kind = $2 AND layout_kind = ${ACTIVE_REVISION_LAYOUT_SQL} AND NOT set_aside AND id NOT IN (
       SELECT id FROM (SELECT id FROM app_office_revisions WHERE office_id = $1 AND kind = $2 AND layout_kind = ${ACTIVE_REVISION_LAYOUT_SQL} AND NOT set_aside ORDER BY id DESC LIMIT $3) newest
       UNION ${firstOf("hour", "$4::integer")} UNION ${firstOf("day", "$5::integer")})`,
    [officeId, kind, REVISIONS_KEPT, HOURLY_REVISION_DAYS, DAILY_REVISION_DAYS]);
}
