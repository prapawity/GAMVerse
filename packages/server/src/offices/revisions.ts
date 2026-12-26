import { ACTIVE_REVISION_LAYOUT_SQL } from "./village/revisionLayout.js";
import type { Pool, PoolClient } from "pg";
import { readRoomLayout, type OfficeLayoutKind } from "@gammyverse/shared";
import { recordAuditEvent } from "../infra/audit.js";
import { database } from "../infra/db.js";
import { readPlatformFeatureFlags } from "../infra/platformFeatures.js";
import { persistDeskProjection } from "./deskRepository.js";
import { OfficeActionError } from "./officeActionError.js";
import { propAuthors } from "./propAuthors.js";
import { getOfficeRole, saveOfficeMapLayout, saveOfficeProps } from "./repository.js";
import { keepRevision, REVISION_KINDS, type RevisionKind } from "./revisionStore.js";

/** setAside: not an earlier state of the office but work that somebody could not save (keptWork.ts); replacedBy is that person. */
export type OfficeRevision = { id: string; kind: RevisionKind; itemCount: number; replacedBy: string; replacedAt: string; setAside: boolean };
const RESTORE_ROLES = ["owner", "admin", "maintainer"];
const ACCESS_DENIED = "Only the office owner, admins and maintainers can use older versions.";
const NOT_FOUND = "This version is no longer available.";
const EDITING_OFF: Record<RevisionKind, string> = { props: "Prop editing is disabled platform-wide.", map: "Map editing is disabled platform-wide." };

export async function requireRestoreRole(actor: string, isMaintainer: boolean, officeId: string) {
  const role = await getOfficeRole(actor, officeId, isMaintainer);
  if (!role || !RESTORE_ROLES.includes(role)) throw new OfficeActionError(403, ACCESS_DENIED);
}

/** The maintainer switches stop every save for everybody, and bringing a version back is a save. */
async function requireEditingOn(kind: RevisionKind, readFeatures: typeof readPlatformFeatureFlags) {
  const flags = await readFeatures().catch(() => { throw new OfficeActionError(503, "Could not verify platform feature settings."); });
  if (!(kind === "props" ? flags.propEditing : flags.mapEditing)) throw new OfficeActionError(423, EDITING_OFF[kind]);
}

/** What the office looked like before earlier changes, newest first: everything that is kept. revisionStore.ts bounds it to about 130 of each kind. */
export async function listOfficeRevisions(actor: string, isMaintainer: boolean, officeId: string, store: Pool | null = database): Promise<OfficeRevision[]> {
  if (!store) throw new Error("Office versions require PostgreSQL.");
  await requireRestoreRole(actor, isMaintainer, officeId);
  const result = await store.query<{ id: string; kind: RevisionKind; item_count: number; replaced_by: string; replaced_at: Date; set_aside: boolean }>(
    // Only "ORDER BY id" would sort the text, where 999 comes after 1000.
    `SELECT id::text, kind, item_count, replaced_by, replaced_at, set_aside FROM app_office_revisions versions WHERE office_id = $1 AND layout_kind = ${ACTIVE_REVISION_LAYOUT_SQL} ORDER BY versions.id DESC`, [officeId]);
  return result.rows.map((row) => ({ id: row.id, kind: row.kind, itemCount: row.item_count, replacedBy: row.replaced_by, replacedAt: row.replaced_at.toISOString(), setAside: row.set_aside }));
}

/** Puts the furniture back as it was. The state before this step is kept as well, so it can be undone again. */
async function restoreProps(client: PoolClient, actor: string, officeId: string, revisionId: string) {
  await client.query("SELECT 1 FROM app_office_props WHERE office_id = $1 FOR UPDATE", [officeId]);
  await keepRevision(client, { officeId, kind: "props", replacedBy: actor, always: true });
  // The content was checked when it was saved. Checking it as new would refuse furniture that older rules allowed.
  const updated = await client.query(
    `UPDATE app_office_props SET props = revisions.content, config_version = config_version + 1, updated_at = now()
     FROM app_office_revisions revisions WHERE app_office_props.office_id = $1 AND revisions.office_id = $1 AND revisions.id = $2 AND revisions.kind = 'props' AND revisions.layout_kind = ${ACTIVE_REVISION_LAYOUT_SQL}`, [officeId, revisionId]);
  if (!updated.rowCount) throw new OfficeActionError(404, NOT_FOUND);
}

/** Desks that a map change removed come back empty; give them back to their people, unless those chose another desk. */
async function returnDesks(client: PoolClient, officeId: string, config: unknown, expected: { configVersion: number; config: unknown }) {
  // A subsequent switch invalidates the entire restore. A concurrent claim or release affects only that desk.
  const previouslyOccupied = new Set(readRoomLayout(expected.config).zones.filter(zone => zone.kind === "private" && zone.ownerUsername).map(zone => zone.id));
  const owned = readRoomLayout(config).zones.filter((zone) => zone.kind === "private" && zone.ownerUsername && !previouslyOccupied.has(zone.id));
  const map = await client.query<{ config: unknown; config_version: number; desks_version: number }>("SELECT config, config_version, desks_version FROM app_office_map_layouts WHERE office_id = $1 FOR UPDATE", [officeId]);
  if (map.rows[0]?.config_version !== expected.configVersion) return;
  const returned = await client.query(
    `UPDATE app_office_desks desks SET owner_username = wanted.username, updated_at = now()
     FROM unnest($2::text[], $3::text[]) AS wanted(zone_id, username)
     WHERE desks.office_id = $1 AND desks.zone_id = wanted.zone_id AND desks.retired_at IS NULL AND desks.owner_username IS NULL
       AND (EXISTS (SELECT 1 FROM app_office_memberships members WHERE members.office_id = $1 AND members.username = wanted.username)
         OR EXISTS (SELECT 1 FROM app_offices offices WHERE offices.id = $1 AND offices.owner_username = wanted.username))
       AND NOT EXISTS (SELECT 1 FROM app_office_desks other WHERE other.office_id = $1 AND other.owner_username = wanted.username AND other.retired_at IS NULL)`,
    [officeId, owned.map((zone) => zone.id), owned.map((zone) => zone.ownerUsername)]);
  if (returned.rowCount) await persistDeskProjection(client, officeId, map.rows[0]?.config);
}

async function transaction(store: Pool, action: (client: PoolClient) => Promise<void>) {
  const client = await store.connect();
  try { await client.query("BEGIN"); await action(client); await client.query("COMMIT"); }
  catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function restoreOfficeRevision(actor: string, isMaintainer: boolean, officeId: string, revisionId: unknown, store: Pool | null = database, readFeatures = readPlatformFeatureFlags) {
  if (!store) throw new Error("Office versions require PostgreSQL.");
  await requireRestoreRole(actor, isMaintainer, officeId);
  if (typeof revisionId !== "string" || !/^\d{1,18}$/.test(revisionId)) throw new OfficeActionError(404, NOT_FOUND);
  const found = await store.query<{ kind: RevisionKind; version: number; set_aside: boolean; config: unknown; active_version: number; layout_kind: OfficeLayoutKind }>(
    `SELECT kind, version, set_aside, layout_kind, CASE WHEN kind = 'map' OR set_aside THEN content END AS config,
      CASE WHEN kind = 'map' THEN COALESCE((SELECT config_version FROM app_office_map_layouts WHERE office_id = $1), 1)
        ELSE COALESCE((SELECT config_version FROM app_office_props WHERE office_id = $1), 1) END AS active_version
      FROM app_office_revisions WHERE office_id = $1 AND id = $2 AND layout_kind = ${ACTIVE_REVISION_LAYOUT_SQL}`, [officeId, revisionId]);
  const revision = found.rows[0];
  if (!revision || !REVISION_KINDS.includes(revision.kind)) throw new OfficeActionError(404, NOT_FOUND);
  await requireEditingOn(revision.kind, readFeatures);
  let restoredMap: { configVersion: number; config: unknown } | undefined;
  if (revision.kind === "map") {
    // The normal map save checks it against the furniture of today and keeps the version it replaces.
    restoredMap = await saveOfficeMapLayout(actor, isMaintainer, officeId, { ...revision.config as object, configVersion: revision.active_version, layoutKind: revision.layout_kind }, { store, role: getOfficeRole });
  } else if (revision.set_aside) {
    // This furniture was never in the office, so it is checked like every new save.
    await saveOfficeProps(actor, officeId, { props: revision.config, configVersion: revision.active_version, layoutKind: revision.layout_kind }, isMaintainer, { store, role: getOfficeRole });
  }
  await transaction(store, async (client) => {
    if (revision.kind === "map" && restoredMap) await returnDesks(client, officeId, revision.config, restoredMap);
    else if (!revision.set_aside) await restoreProps(client, actor, officeId, revisionId);
    await recordAuditEvent(client, { actorUsername: actor, action: "office.version_restored", targetType: "office", targetId: officeId, metadata: { kind: revision.kind, version: revision.version } });
  });
  if (revision.kind === "props") propAuthors.forget(officeId);
  return { kind: revision.kind };
}
