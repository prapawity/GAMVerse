import type { Pool, PoolClient } from "pg";
import { MAX_OFFICE_PROPS, canPlaceFromShelf } from "@gammyverse/shared";
import { database } from "../../infra/db.js";
import { keepRevision } from "../revisionStore.js";
import {
  archiveCurrent,
  canonicalLayout,
  combinedLayout,
  json,
  lockVillage,
  rawConfigFor,
  rawConfigWithOwners,
  object,
  rawPropsFor,
  snapshot,
} from "./storage.js";
import {
  VillageProblem,
  type VillageAction,
  type VillageDestination,
  type VillagePlan,
  type VillageSnapshot,
  type VillageVersions,
  type ShelfPlan,
} from "./types.js";
export * from "./types.js";
const VILLAGE_LOCK_TIMEOUT_MS = 5_000;
const VILLAGE_IDLE_TRANSACTION_TIMEOUT_MS = 20_000;

/** Switches maps using the same map -> furniture -> office locks as ordinary edits and bookings. */
export class VillageRepository {
  constructor(private readonly store: Pool | null = database) {}
  private async within<T>(
    actor: string,
    officeId: string,
    write: boolean,
    work: (client: PoolClient, current: VillageSnapshot) => Promise<T>,
    includeArchive = true,
    archiveId?: string,
  ): Promise<T> {
    if (!this.store) throw new VillageProblem("unavailable", "Moving an office requires PostgreSQL.");
    const client = await this.store.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('lock_timeout', $1, true), set_config('idle_in_transaction_session_timeout', $2, true)", [
        String(VILLAGE_LOCK_TIMEOUT_MS),
        String(VILLAGE_IDLE_TRANSACTION_TIMEOUT_MS),
      ]);
      await lockVillage(client, actor, officeId, write);
      const result = await work(client, await snapshot(client, actor, officeId, includeArchive, archiveId));
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      if (error && typeof error === "object" && "code" in error && ["55P03", "40P01"].includes(String(error.code))) {
        throw new VillageProblem("busy", "The office is changing. Reload and try again.");
      }
      throw error;
    } finally {
      client.release();
    }
  }
  read(actor: string, officeId: string, includeArchive = true, archiveId?: string): Promise<VillageSnapshot> {
    return this.within(actor, officeId, false, async (_client, current) => current, includeArchive, archiveId);
  }
  switch(
    actor: string,
    officeId: string,
    action: VillageAction,
    expected: VillageVersions,
    plan: VillagePlan,
    archiveId?: string,
  ): Promise<VillageSnapshot> {
    return this.within(
      actor,
      officeId,
      true,
      async (client, current) => {
        sameVersions(current.versions, expected);
        if ((action === "history") !== (archiveId !== undefined))
          throw new VillageProblem("invalid", "Choose a saved office layout before restoring it.");
        const nextState = transition(current, action);
        const tenTeams = action === "expand" || (action !== "move" && Boolean(current.opposite?.tenTeams));
        const immediateUndo = action === "history" && current.lastTransferAction === "expand" && current.history?.[0]?.id === archiveId;
        // Save the live state before planning. A failed confirmation rolls the copy back too.
        await archiveCurrent(client, current, { state: nextState, tenTeams, action, immediateUndo });
        const next = await plan(current);
        const destination = next.rawConfig === undefined ? next.layout : combinedLayout(next.rawConfig, next.rawProps ?? next.layout.props);
        checkBookings(current, { ...next, layout: destination });
        if (destination.props.length > MAX_OFFICE_PROPS) throw new VillageProblem("limit", "The destination has too many objects.");
        const layout = await canonicalLayout(client, officeId, destination);
        const rawProps = next.rawProps ?? rawPropsFor(layout.props, current.rawProps);
        const config =
          next.rawConfig === undefined ? rawConfigFor(current.rawConfig, layout, rawProps) : rawConfigWithOwners(next.rawConfig, layout);
        await keepRevision(client, { officeId, kind: "map", replacedBy: actor, always: true });
        await keepRevision(client, { officeId, kind: "props", replacedBy: actor, always: true });
        await client.query(
          "UPDATE app_office_map_layouts SET config=$2::jsonb,config_version=config_version+1,updated_at=now() WHERE office_id=$1",
          [officeId, json(config)],
        );
        await client.query(
          "UPDATE app_office_props SET props=$2::jsonb,config_version=config_version+1,updated_at=now() WHERE office_id=$1",
          [officeId, json(rawProps)],
        );
        await client.query(
          "UPDATE app_office_village_states SET state=$2,shelf=$3::jsonb,transfer_version=transfer_version+1,updated_by=$4,updated_at=now(),ten_teams=$5 WHERE office_id=$1",
          [officeId, nextState, json(next.shelf), actor, tenTeams],
        );
        await client.query("UPDATE app_offices SET last_activity_at=now() WHERE id=$1", [officeId]);
        return snapshot(client, actor, officeId);
      },
      true,
      archiveId,
    );
  }
  placeShelf(actor: string, officeId: string, expected: VillageVersions, plan: ShelfPlan): Promise<VillageSnapshot> {
    return this.within(actor, officeId, true, async (client, current) => {
      sameVersions(current.versions, expected);
      const placement = await plan(current);
      if (!Number.isInteger(placement.itemIndex) || placement.itemIndex < 0 || placement.itemIndex >= current.shelf.length)
        throw new VillageProblem("stale", "This shelf item is no longer available.");
      if (current.layout.props.length >= MAX_OFFICE_PROPS) throw new VillageProblem("limit", "The office has too many objects.");
      const existing = Array.isArray(current.rawProps) ? current.rawProps : current.layout.props;
      if (existing.some((prop) => object(prop).id === placement.prop.id))
        throw new VillageProblem("invalid", "This object id is already used.");
      const original = current.shelf[placement.itemIndex]!;
      if (!canPlaceFromShelf(original) || placement.prop.asset !== original.asset)
        throw new VillageProblem("invalid", "This object cannot be placed from the shelf.");
      const prop = { ...original, ...placement.prop };
      const rawProps = [...(Array.isArray(current.rawProps) ? current.rawProps : current.layout.props), prop];
      const shelf = current.shelf.filter((_entry, index) => index !== placement.itemIndex);
      // Furniture remains on its own version path. Do not change map geometry or desk versions.
      await client.query(
        "UPDATE app_office_props SET props=$2::jsonb,config_version=config_version+1,updated_at=now() WHERE office_id=$1",
        [officeId, json(rawProps)],
      );
      await client.query(
        "UPDATE app_office_village_states SET shelf=$2::jsonb,transfer_version=transfer_version+1,updated_by=$3,updated_at=now() WHERE office_id=$1",
        [officeId, json(shelf), actor],
      );
      await client.query("UPDATE app_offices SET last_activity_at=now() WHERE id=$1", [officeId]);
      return snapshot(client, actor, officeId);
    });
  }
}
function sameVersions(current: VillageVersions, expected: VillageVersions) {
  for (const key of ["configVersion", "desksVersion", "propsVersion", "transferVersion", "people", "reservations"] as const) {
    if (current[key] !== expected[key])
      throw new VillageProblem("stale", "The office changed after this preview. Reload it before continuing.");
  }
  if (JSON.stringify(current.bookedRooms) !== JSON.stringify(expected.bookedRooms))
    throw new VillageProblem("stale", "The room bookings changed after this preview.");
}
function transition(current: VillageSnapshot, action: VillageAction) {
  if (action === "expand") return "village" as const;
  if (action === "history" && current.opposite) return current.opposite.kind === "village" ? "village" : "restored";
  if (action === "move" && current.state === "original") return "village";
  if (action === "restore" && current.state === "village" && current.opposite) return "restored";
  if (action === "return" && current.state === "restored" && current.opposite) return "village";
  throw new VillageProblem("stale", "This office is no longer in the state shown by the preview.");
}
function checkBookings(current: VillageSnapshot, next: VillageDestination) {
  const rooms = new Set(next.layout.zones.filter((zone) => zone.kind === "meeting").map((zone) => zone.id));
  if (current.bookedRoomIds.some((id) => !rooms.has(id))) throw new VillageProblem("bookings", "A booked room would be lost.");
}
