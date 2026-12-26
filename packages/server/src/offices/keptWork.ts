import type { Pool } from "pg";
import { MAP_LIMITS, readRoomLayout, readOfficeLayoutKind } from "@gammyverse/shared";
import { database } from "../infra/db.js";
import { MAX_OFFICE_PROPS } from "./limits.js";
import { OfficeActionError } from "./officeActionError.js";
import { requireRestoreRole } from "./revisions.js";
import type { RevisionKind } from "./revisionStore.js";

/** So many maps, and as many sets of furniture, are kept for people whose work met a newer map. The oldest go first; the list of versions says so. */
export const SET_ASIDE_KEPT = 20;
const UNREADABLE = "This work could not be read, so it was not kept.";
const COUNTED_LISTS = ["zones", "walls", "doors", "floors"] as const;

/** Only what the reader understands completely is kept: half of somebody's work must not be called kept. */
function readWork(kind: RevisionKind, value: unknown): { content: unknown; itemCount: number } {
  const raw = (typeof value === "object" && value !== null && "layout" in value ? value.layout : null) as Record<string, unknown> | null;
  if (typeof raw !== "object" || raw === null) throw new OfficeActionError(400, UNREADABLE);
  const list = (field: string) => (Array.isArray(raw[field]) ? raw[field] as unknown[] : []);
  if (list("props").length > MAX_OFFICE_PROPS || COUNTED_LISTS.some((field) => list(field).length > MAP_LIMITS[field])) throw new OfficeActionError(400, UNREADABLE);
  const layout = readRoomLayout({ layout: raw });
  const complete = kind === "props" ? layout.props.length === list("props").length : COUNTED_LISTS.every((field) => (layout[field]?.length ?? 0) === list(field).length) && (raw.ground == null || Boolean(layout.ground));
  if (!complete) throw new OfficeActionError(400, UNREADABLE);
  if (kind === "props") return { content: layout.props, itemCount: layout.props.length };
  const { props: _furniture, ...map } = layout;
  void _furniture;
  return { content: { version: 1, layout: map }, itemCount: layout.zones.length };
}

/** Puts an unsaved map or its furniture beside the earlier versions. Nobody in the office sees a change; restoring it is a normal save. */
export async function keepUnsavedWork(actor: string, isMaintainer: boolean, officeId: string, kind: unknown, value: unknown, store: Pool | null = database) {
  if (!store) throw new Error("Office versions require PostgreSQL.");
  await requireRestoreRole(actor, isMaintainer, officeId);
  if (kind !== "map" && kind !== "props") throw new OfficeActionError(404, "Office not found.");
  const layoutKind = readOfficeLayoutKind(value);
  if (!layoutKind) throw new OfficeActionError(400, "The saved work has an invalid layout kind.");
  const { content, itemCount } = readWork(kind, value);
  const table = kind === "map" ? "app_office_map_layouts" : "app_office_props";
  const kept = await store.query<{ id: string; replaced_at: Date; layout_kind: string }>(
    `INSERT INTO app_office_revisions(office_id, kind, version, content, item_count, replaced_by, set_aside, layout_kind)
     VALUES ($1, $2, COALESCE((SELECT config_version FROM ${table} WHERE office_id = $1), 1), $3::jsonb, $4, $5, true, $6) RETURNING id::text, replaced_at, layout_kind`,
    [officeId, kind, JSON.stringify(content), itemCount, actor, layoutKind]);
  await store.query(
    `DELETE FROM app_office_revisions WHERE office_id = $1 AND kind = $2 AND layout_kind = $4 AND set_aside AND id NOT IN (
       SELECT id FROM app_office_revisions WHERE office_id = $1 AND kind = $2 AND layout_kind = $4 AND set_aside ORDER BY id DESC LIMIT $3)`, [officeId, kind, SET_ASIDE_KEPT, kept.rows[0]!.layout_kind]);
  return { id: kept.rows[0]!.id, keptAt: kept.rows[0]!.replaced_at.toISOString() };
}
