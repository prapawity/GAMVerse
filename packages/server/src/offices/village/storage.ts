import type { PoolClient } from "pg";
import { isTenTeamVillage, projectDeskOwners, readRoomLayout, teamHouses, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { desksVersionOf, readOfficeDesks } from "../deskRepository.js";
import { VillageProblem, type VillageArchive, type VillageSnapshot, type StoredVillageState, type VillageAction } from "./types.js";
import { readVillageHistory } from "./historyStorage.js";
export const VILLAGE_ENTRY_LIMIT_COUNT = 12;
const VILLAGE_ENTRY_WINDOW_HOURS = 24;
const EMPTY_CONFIG = { version: 1, layout: { version: 1, props: [], zones: [], walls: [], doors: [] } };
export const json = (value: unknown) => JSON.stringify(value);
export const object = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
export function combinedLayout(config: unknown, props: unknown): RoomLayout {
  const layout = readRoomLayout(config);
  return readRoomLayout({ layout: { ...layout, props: Array.isArray(props) ? props : layout.props } });
}
export async function lockVillage(client: PoolClient, actor: string, officeId: string, write: boolean) {
  await owner(client, actor, officeId, "");
  if (write)
    await client.query(
      "INSERT INTO app_office_map_layouts(office_id, config_version, config) VALUES ($1, 1, $2::jsonb) ON CONFLICT DO NOTHING",
      [officeId, json(EMPTY_CONFIG)],
    );
  await client.query("SELECT 1 FROM app_office_map_layouts WHERE office_id = $1 FOR " + (write ? "UPDATE" : "SHARE"), [officeId]);
  if (write)
    await client.query(
      "INSERT INTO app_office_props(office_id, config_version, props) SELECT $1, 1, COALESCE(config #> '{layout,props}', '[]'::jsonb) FROM app_office_map_layouts WHERE office_id = $1 ON CONFLICT DO NOTHING",
      [officeId],
    );
  await client.query("SELECT 1 FROM app_office_props WHERE office_id = $1 FOR " + (write ? "UPDATE" : "SHARE"), [officeId]);
  await owner(client, actor, officeId, write ? "UPDATE" : "SHARE");
  if (write) {
    const raw = (await client.query<{ config: unknown }>("SELECT config FROM app_office_map_layouts WHERE office_id=$1", [officeId]))
      .rows[0]!.config;
    const existing = new Set((await readOfficeDesks(client, officeId)).map((desk) => desk.zoneId));
    for (const zone of readRoomLayout(raw).zones)
      if (zone.kind === "private" && !existing.has(zone.id)) {
        await client.query("INSERT INTO app_office_desks(office_id,zone_id,owner_username) VALUES($1,$2,$3)", [
          officeId,
          zone.id,
          zone.ownerUsername ?? null,
        ]);
      }
  }

  if (write)
    await client.query("INSERT INTO app_office_village_states(office_id, updated_by) VALUES ($1, $2) ON CONFLICT DO NOTHING", [
      officeId,
      actor,
    ]);
  await client.query("SELECT 1 FROM app_office_village_states WHERE office_id = $1 FOR " + (write ? "UPDATE" : "SHARE"), [officeId]);
}
async function owner(client: PoolClient, actor: string, officeId: string, lock: string) {
  const result = await client.query(
    "SELECT 1 FROM app_offices WHERE id = $1 AND owner_username = $2 AND archived_at IS NULL" + (lock ? " FOR " + lock : ""),
    [officeId, actor],
  );
  if (!result.rowCount) throw new VillageProblem("denied", "Only the current office owner can move or restore this office.");
}
type MapRow = { config: unknown; config_version: number; desks_version: number };
export async function snapshot(
  client: PoolClient,
  actor: string,
  officeId: string,
  includeArchive = true,
  archiveId?: string,
): Promise<VillageSnapshot> {
  const map = (
    await client.query<MapRow>("SELECT config, config_version, desks_version FROM app_office_map_layouts WHERE office_id = $1", [officeId])
  ).rows[0] ?? { config: EMPTY_CONFIG, config_version: 1, desks_version: 0 };
  const embeddedProps = object(object(map.config).layout).props;
  const props = (
    await client.query<{ props: unknown; config_version: number }>(
      "SELECT props, config_version FROM app_office_props WHERE office_id = $1",
      [officeId],
    )
  ).rows[0] ?? { props: embeddedProps === undefined ? [] : embeddedProps, config_version: 1 };
  const state = (
    await client.query<{ state: StoredVillageState; transfer_version: number; shelf: RoomLayoutProp[]; ten_teams: boolean }>(
      "SELECT state, transfer_version, shelf, ten_teams FROM app_office_village_states WHERE office_id = $1",
      [officeId],
    )
  ).rows[0] ?? { state: "original" as const, transfer_version: 0, shelf: [], ten_teams: false };
  const bookings = (
    await client.query<{ zone_id: string; attendee_count: number }>(
      "SELECT zone_id, attendee_count FROM app_office_meeting_reservations WHERE office_id = $1 AND cancelled_at IS NULL AND ends_at > now()",
      [officeId],
    )
  ).rows;
  const bookedRoomIds = [...new Set(bookings.map((row) => row.zone_id))].sort();
  const seatCounts = new Map<string, number>();
  for (const booking of bookings)
    seatCounts.set(booking.zone_id, Math.max(seatCounts.get(booking.zone_id) ?? 0, Number(booking.attendee_count)));
  const requiredSeats = Object.fromEntries(seatCounts);

  const people = Number(
    (
      await client.query<{ people: number }>(
        "SELECT 1 + count(*) FILTER (WHERE members.username <> offices.owner_username)::integer AS people FROM app_offices offices LEFT JOIN app_office_memberships members ON members.office_id = offices.id WHERE offices.id = $1 GROUP BY offices.id",
        [officeId],
      )
    ).rows[0]!.people,
  );
  const oppositeKind = state.state === "village" ? "original" : "village";
  const transferHistory = await readVillageHistory(client, officeId);
  const archived =
    archiveId !== undefined
      ? (
          await client.query<ArchiveRow>("SELECT * FROM app_office_village_archives WHERE office_id=$1 AND id::text=$2", [
            officeId,
            archiveId,
          ])
        ).rows[0]
      : includeArchive
        ? (
            await client.query<ArchiveRow>(
              "SELECT * FROM app_office_village_archives WHERE office_id=$1 AND kind=$2 ORDER BY transfer_version DESC LIMIT 1",
              [officeId, oppositeKind],
            )
          ).rows[0]
        : undefined;
  if (archiveId !== undefined && !archived) throw new VillageProblem("stale", "This saved office layout is no longer available.");
  const desks = await readOfficeDesks(client, officeId);
  const parsed = combinedLayout(map.config, props.props);
  const present = new Set(desks.map((desk) => desk.zoneId));
  const legacy = parsed.zones
    .filter((zone) => zone.kind === "private" && !present.has(zone.id))
    .map((zone) => ({ id: "", officeId, zoneId: zone.id, ownerUsername: zone.ownerUsername ?? null }));
  const projected = projectDeskOwners(parsed, [...desks, ...legacy]);
  return {
    officeId,
    actor,
    state: state.state,
    tenTeams: state.ten_teams,
    ...transferHistory,
    versions: {
      configVersion: map.config_version,
      desksVersion: desksVersionOf(map),
      propsVersion: props.config_version,
      transferVersion: state.transfer_version,
      people,
      bookedRooms: bookedRoomIds,
      reservations: bookings.length,
    },
    layout: projected,
    shelf: state.shelf,
    bookedRoomIds,
    bookedCount: bookings.length,
    requiredSeats,
    opposite: archived ? archive(archived) : null,
    rawConfig: map.config,
    rawProps: props.props,
  };
}
type ArchiveRow = {
  id: string;
  kind: "original" | "village";
  ten_teams: boolean;
  raw_config: unknown;
  raw_props: unknown;
  shelf: RoomLayoutProp[];
  desks: unknown[];
  created_by: string;
  created_at: Date;
};
function archive(row: ArchiveRow): VillageArchive {
  return {
    id: String(row.id),
    kind: row.kind,
    tenTeams: row.ten_teams,
    rawConfig: row.raw_config,
    rawProps: row.raw_props,
    layout: combinedLayout(row.raw_config, row.raw_props),
    shelf: row.shelf,
    desks: row.desks,
    createdBy: row.created_by,
    createdAt: row.created_at.toISOString(),
  };
}
export async function archiveCurrent(
  client: PoolClient,
  current: VillageSnapshot,
  next: { state: StoredVillageState; tenTeams: boolean; action: VillageAction; immediateUndo: boolean },
) {
  const staysOriginal = current.state !== "village" && next.state !== "village";
  if ((next.state === "village" || staysOriginal) && !next.immediateUndo) {
    const recent = await client.query<{ count: number }>(
      "SELECT count(*)::integer AS count FROM app_office_village_archives WHERE office_id=$1 AND created_at > now()-make_interval(hours=>$2) AND (kind='original' OR source_metadata->>'destinationKind' IN ('village','ten-teams'))",
      [current.officeId, VILLAGE_ENTRY_WINDOW_HOURS],
    );
    if (recent.rows[0]!.count >= VILLAGE_ENTRY_LIMIT_COUNT)
      throw new VillageProblem("switch-limit", "This office has reached its limit of 12 layout changes in 24 hours. Try again later.");
  }
  const displayKind =
    current.tenTeams || isTenTeamVillage(current.layout)
      ? "ten-teams"
      : current.state === "village" || teamHouses(current.layout).length > 0
        ? "village"
        : "original";
  await client.query(
    "INSERT INTO app_office_village_archives(office_id,kind,ten_teams,transfer_version,raw_config,raw_props,shelf,desks,source_metadata,created_by) SELECT $1,$2,$6,$3,maps.config,furniture.props,$4::jsonb, COALESCE((SELECT jsonb_agg(to_jsonb(desks)) FROM app_office_desks desks WHERE desks.office_id=$1),'[]'::jsonb), jsonb_build_object('map',to_jsonb(maps)-'config','props',to_jsonb(furniture)-'props','office',to_jsonb(offices),'transferAction',$7::text,'destinationKind',$8::text,'displayKind',$9::text),$5 FROM app_office_map_layouts maps JOIN app_office_props furniture USING(office_id) JOIN app_offices offices ON offices.id=maps.office_id WHERE maps.office_id=$1",
    [
      current.officeId,
      current.state === "village" ? "village" : "original",
      current.versions.transferVersion,
      json(current.shelf),
      current.actor,
      current.tenTeams ?? false,
      next.action,
      next.tenTeams ? "ten-teams" : next.state === "village" ? "village" : "original",
      displayKind,
    ],
  );
}
export async function canonicalLayout(client: PoolClient, officeId: string, layout: RoomLayout): Promise<RoomLayout> {
  const zoneIds = layout.zones.filter((zone) => zone.kind === "private").map((zone) => zone.id);
  if (new Set(zoneIds).size !== zoneIds.length) throw new VillageProblem("desks", "The destination contains duplicate desk rooms.");
  const current = await readOfficeDesks(client, officeId);
  if (current.some((desk) => desk.ownerUsername && !zoneIds.includes(desk.zoneId)))
    throw new VillageProblem("desks", "An occupied desk would be lost.");
  await client.query(
    "UPDATE app_office_desks SET retired_at=now(), updated_at=now() WHERE office_id=$1 AND retired_at IS NULL AND NOT(zone_id=ANY($2::text[]))",
    [officeId, zoneIds],
  );
  const active = new Set(current.map((desk) => desk.zoneId));
  for (const zoneId of zoneIds) {
    if (active.has(zoneId)) continue;
    const previous = (
      await client.query<{ id: string }>(
        "SELECT id FROM app_office_desks WHERE office_id=$1 AND zone_id=$2 AND retired_at IS NOT NULL ORDER BY updated_at DESC,id LIMIT 1 FOR UPDATE",
        [officeId, zoneId],
      )
    ).rows[0];
    if (previous)
      await client.query("UPDATE app_office_desks SET retired_at=NULL, owner_username=NULL,updated_at=now() WHERE id=$1", [previous.id]);
    else await client.query("INSERT INTO app_office_desks(office_id,zone_id) VALUES($1,$2)", [officeId, zoneId]);
  }
  return projectDeskOwners(layout, await readOfficeDesks(client, officeId));
}
/** Preserve fields the current renderer does not understand while applying the planner's new geometry. */
export function rawPropsFor(props: RoomLayoutProp[], ...rawSources: unknown[]): unknown[] {
  const originals = new Map<string, Record<string, unknown>>();
  for (const source of rawSources)
    if (Array.isArray(source))
      for (const raw of source) {
        const row = object(raw);
        if (typeof row.id === "string") originals.set(row.id, row);
      }
  return props.map((prop) => ({ ...originals.get(prop.id), ...prop }));
}
export function rawConfigFor(base: unknown, layout: RoomLayout, props: unknown) {
  const raw = object(base);
  return { ...raw, version: 1, layout: { ...object(raw.layout), ...layout, props } };
}

/** Restore raw geometry verbatim. Only live canonical claims replace the archived owner fields. */
export function rawConfigWithOwners(base: unknown, canonical: RoomLayout) {
  const root = object(base),
    rawLayout = object(root.layout);
  const byId = new Map(canonical.zones.map((zone) => [zone.id, zone]));
  const zones = Array.isArray(rawLayout.zones)
    ? rawLayout.zones.map((raw) => {
        const zone = object(raw),
          current = byId.get(String(zone.id));
        if (current?.kind !== "private") return raw;
        const { ownerUsername: _old, ...rest } = zone;
        return { ...rest, ...(current.ownerUsername ? { ownerUsername: current.ownerUsername } : {}) };
      })
    : rawLayout.zones;
  return { ...root, layout: { ...rawLayout, zones } };
}
