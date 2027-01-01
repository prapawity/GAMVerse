import { checkActivityPlacement } from "./activityPlacement.js";
import { readPlatformFeatureFlags } from "../infra/platformFeatures.js";
import { isFloorOutsideMap } from "@gammyverse/shared";
import { readOfficeMapProjection } from "./officeMapProjection.js";
import { draftLayoutKind, checkDraftLayout, layoutMarker } from "./village/editorLayout.js";
import { ACTIVE_REVISION_LAYOUT_SQL } from "./village/revisionLayout.js";
import type { OfficeLayoutKind } from "@gammyverse/shared";
import { changedPropPlacementError } from "./propPlacementCheck.js";
import { askForStandingPeople } from "./standingPeople.js";
import { tokenHash } from "../infra/tokenHash.js";
import { revokeWaysBack } from "./shareLinks.js";
import { lockOfficeMembers } from "./membershipLock.js";
import { DeskRepository, desksVersionOf, reconcileOfficeDesks, persistDeskProjection, assertDeskMembership } from "./deskRepository.js";
import type { Pool } from "pg";
import { database } from "../infra/db.js";
import { recordAuditEvent } from "../infra/audit.js";
import { randomBytes } from "node:crypto";
import { MAX_OFFICE_PROPS } from "./limits.js";
import { keepRevision, LARGE_CHANGE_ITEMS } from "./revisionStore.js";
import { lastMapEditor } from "./lastMapEditor.js";
import { countPropsCutOff, DEFAULT_MAP_SIZE, isPropInside, type MapSize } from "./propBoundary.js";
import { createRemovalGuard, type RemovalGuard } from "./removalGuard.js";
import { mergePropOps, parsePropOps, type PropOp, type PropOpConflict } from "./propOps.js";
import { propAuthors } from "./propAuthors.js";
import { DeadLinkError, officeOfMember } from "./entryLinks.js";
import { MAP_LIMITS, campusWorldFromConfig, isTerrainTooDetailed, isValidPropInteraction, newlyBlockedEntrances, readRoomLayout, createRoomPropSupportIndex, roomPropDefinition, spawnProblem, ROOM_DOOR_FRAME_ASSETS, ROOM_WALL_MODEL_ASSETS, type OfficePropsSnapshot, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";

export type OfficePersistenceDependencies = {
  store: Pool | null;
  role: (username: string, officeId: string, isMaintainer: boolean) => Promise<string | null>;
  removals?: RemovalGuard;
  /** Where people stand in the office now. */
  people?: typeof askForStandingPeople;
};
const officeRemovals = createRemovalGuard();
const officePersistenceDependencies = (): OfficePersistenceDependencies => ({ store: database, role: getOfficeRole, people: askForStandingPeople });

export const EMPTY_OFFICE_MAP = { version: 1, layout: { version: 1, props: [], zones: [], walls: [], doors: [] } } as const;

export type OfficeRole = "owner" | "admin" | "user" | "maintainer";
export type OfficeSummary = { id: string; name: string; ownerUsername: string; role: OfficeRole };
export type OfficeInviteSummary = { id: string; officeId: string; officeName: string; inviter: string; role: "admin" | "user"; expiresAt: string };

export class OfficePropsVersionConflict extends Error {
  constructor(readonly latest: OfficePropsSnapshot) {
    super("Office props changed since you opened the editor.");
    this.name = "OfficePropsVersionConflict";
  }
}

export class OfficeMapVersionConflict extends Error {
  /** changedBy is the shown name of the person whose map is there now. */
  constructor(readonly latest: { config: unknown; configVersion: number; changedBy: string | null }) {
    super("The office map changed since you opened the editor. Reload the map before saving your changes.");
    this.name = "OfficeMapVersionConflict";
  }
}

function mergeOfficeProps(configValue: unknown, props: RoomLayoutProp[]) {
  const config = typeof configValue === "object" && configValue !== null ? configValue as Record<string, unknown> : {};
  const currentLayout = readRoomLayout(configValue);
  return { ...config, version: 1, layout: { ...currentLayout, props } };
}

export async function getOfficeProps(username: string, officeId: string, isMaintainer = false): Promise<OfficePropsSnapshot> {
  if (!database) throw new Error("Office props require PostgreSQL.");
  const role = await getOfficeRole(username, officeId, isMaintainer);
  if (!role) throw new Error("Office not found or access denied.");
  // Read the marker with the objects in one snapshot, including pre-split maps with embedded furniture.
  const result = await database.query<{ props: unknown; config_version: number; layout_kind: OfficeLayoutKind }>(
    `SELECT COALESCE(items.props, maps.config #> '{layout,props}', '[]'::jsonb) AS props,
      COALESCE(items.config_version, 1) AS config_version, ${ACTIVE_REVISION_LAYOUT_SQL} AS layout_kind
      FROM app_offices offices LEFT JOIN app_office_props items ON items.office_id = offices.id
      LEFT JOIN app_office_map_layouts maps ON maps.office_id = offices.id WHERE offices.id = $1`, [officeId],
  );
  const row = result.rows[0];
  if (!row) throw new Error("Office not found or access denied.");
  return { props: readRoomLayout({ layout: { props: row.props } }).props, configVersion: row.config_version, ...layoutMarker(row.layout_kind) };
}

export function validateOfficePropInteractions(props: unknown[]) {
  for (const prop of props) {
    if (typeof prop === "object" && prop !== null && "interaction" in prop && prop.interaction !== undefined && !isValidPropInteraction(prop.interaction)) {
      throw new Error("Office prop interaction is invalid.");
    }
  }
}

/** Validate raw props and apply the server-owned fields; throws a user-facing Error when anything is wrong. */
function normalizeOfficeProps(rawProps: unknown[], dimensions: MapSize, previousProps: readonly RoomLayoutProp[]): RoomLayoutProp[] {
  validateOfficePropInteractions(rawProps);
  const props = readRoomLayout({ layout: { props: rawProps } }).props;
  if (props.length !== rawProps.length) {
    // Name the first rejected item so a bad asset or id can be traced instead of guessed.
    const accepted = new Set(props.map((prop) => prop.id));
    const rejected = (rawProps as unknown[]).find((item) => typeof item !== "object" || item === null || !accepted.has(String((item as { id?: unknown }).id)));
    const detail = typeof rejected === "object" && rejected !== null ? ` First rejected: id "${String((rejected as { id?: unknown }).id)}", asset "${String((rejected as { asset?: unknown }).asset)}".` : "";
    throw new Error(`Office props contain unsupported or malformed items (${rawProps.length - props.length} of ${rawProps.length}).${detail}`);
  }
  const ids = new Set<string>();
  // One spatial index replaces a scan of every prop for each stacked/small prop.
  const supportIndex = createRoomPropSupportIndex(props);
  let previousById: Map<string, RoomLayoutProp> | undefined;
  /** The stored prop when this save leaves it where it is. Old problems must not block changes to other props. */
  const unmoved = (prop: RoomLayoutProp, elevation: number) => {
    previousById ??= new Map(previousProps.map((item) => [item.id, item]));
    const previous = previousById.get(prop.id);
    return previous && previous.asset === prop.asset && previous.x === prop.x && previous.z === prop.z
      && previous.rotation === prop.rotation && (previous.elevation ?? 0) === elevation ? previous : undefined;
  };
  let previousSupportIndex: ReturnType<typeof createRoomPropSupportIndex> | undefined;
  for (let index = 0; index < props.length; index += 1) {
    const prop = props[index]!;
    const original = rawProps[index];
    if (typeof original !== "object" || original === null || !("id" in original) || typeof original.id !== "string" || original.id.length < 1 || original.id.length > 128 || ids.has(original.id)) {
      throw new Error("Every office prop needs a unique ID.");
    }
    ids.add(original.id);
    const catalog = roomPropDefinition(prop.asset)!;
    // Collision behavior and footprints are catalog-owned, so a client cannot save
    // different bounds from the preview shown to other members.
    props[index] = { ...prop, id: original.id, collision: catalog.collision, width: catalog.width, depth: catalog.depth };
    const { x, z, rotation } = props[index]!;
    if (![x, z, rotation].every(Number.isFinite)) throw new Error("Office prop coordinates are invalid.");
    const rawElevation = "elevation" in original ? original.elevation : 0;
    if (typeof rawElevation !== "number" || !Number.isFinite(rawElevation) || rawElevation < 0 || rawElevation > 15) throw new Error("Office prop elevation is invalid.");
    if ((catalog.placementClass === "small" && !catalog.allowFloorPlacement) || rawElevation > 0.001) {
      if (!catalog.wallMounted) {
        const support = supportIndex.find(prop.asset, x, z, rotation, prop.id);
        if (support && Math.abs(support.elevation - rawElevation) <= 0.02) {
          props[index]!.elevation = support.elevation;
        } else {
          // Reject new overhangs, including when a valid support is removed.
          if (!unmoved(prop, rawElevation)) {
            throw new Error(`"${catalog.label}" needs a table or shelf that fits its footprint. Shelves can stack on another shelf.`);
          }
          previousSupportIndex ??= createRoomPropSupportIndex(previousProps);
          const oldSupport = previousSupportIndex.find(prop.asset, x, z, rotation, prop.id);
          if (oldSupport && Math.abs(oldSupport.elevation - rawElevation) <= 0.02) {
            throw new Error(`"${catalog.label}" would lose its support. Move or remove it before moving its table or shelf.`);
          }
        }
      }
    }
    if (!isPropInside(props[index]!, dimensions) && !unmoved(prop, rawElevation)) {
      throw new Error(`A prop is outside the ${dimensions.width} × ${dimensions.depth} m office boundary.`);
    }
  }
  return props;
}

async function officeMapGeometry(storage: Pick<Pool, "query">, officeId: string) {
  const mapConfigResult = await storage.query<{ config: unknown }>("SELECT config FROM app_office_map_layouts WHERE office_id = $1 FOR SHARE", [officeId]);
  const layout = readRoomLayout(mapConfigResult.rows[0]?.config);
  return { dimensions: layout.dimensions ?? DEFAULT_MAP_SIZE, walls: layout.walls, doors: layout.doors, zones: layout.zones };
}

export async function saveOfficeProps(username: string, officeId: string, value: unknown, isMaintainer = false, dependencies = officePersistenceDependencies()): Promise<OfficePropsSnapshot> {
  const storage = dependencies.store;
  if (!storage) throw new Error("Office props require PostgreSQL.");
  const role = await dependencies.role(username, officeId, isMaintainer);
  if (!role) throw new Error("Office not found or access denied.");
  const removals = dependencies.removals ?? officeRemovals;
  if (typeof value !== "object" || value === null) throw new Error("Office props are invalid.");
  const layoutKind = draftLayoutKind(value);
  const body = value as { props?: unknown; configVersion?: unknown };
  if (!Number.isInteger(body.configVersion) || Number(body.configVersion) < 1) throw new Error("Office props version is invalid.");
  if (!Array.isArray(body.props) || body.props.length > MAX_OFFICE_PROPS) throw new Error(`Office props limit exceeded (maximum ${MAX_OFFICE_PROPS.toLocaleString()}).`);
  validateOfficePropInteractions(body.props);
  // Whoever furnishes may stand there: the office moves them beside the new thing.
  const standing = (await dependencies.people?.(officeId) ?? []).filter(person => person.username !== username);

  let giveBackRemovals = () => {};
  const client = await storage.connect();
  try {
    await client.query("BEGIN");
    // A switch must not change the map between a placement check and its commit. Lock map before props, on this connection.
    const geometry = await officeMapGeometry(client, officeId);
    const dimensions = geometry.dimensions;
    // Create the row once, then serialize saves through its row lock.
    await client.query(
      `INSERT INTO app_office_props(office_id, config_version, props)
       VALUES ($1, 1, COALESCE((SELECT config #> '{layout,props}' FROM app_office_map_layouts WHERE office_id = $1), '[]'::jsonb))
       ON CONFLICT (office_id) DO NOTHING`, [officeId],
    );
    const current = await client.query<{ props: unknown; config_version: number }>(
      "SELECT props, config_version FROM app_office_props WHERE office_id = $1 FOR UPDATE", [officeId],
    );
    const row = current.rows[0]!;
    await checkDraftLayout(client, officeId, [layoutKind]);
    if (row.config_version !== Number(body.configVersion)) {
      await client.query("ROLLBACK");
      throw new OfficePropsVersionConflict({
        props: readRoomLayout({ layout: { props: row.props } }).props,
        configVersion: row.config_version, ...layoutMarker(layoutKind),
      });
    }
    const previousProps = readRoomLayout({ layout: { props: row.props } }).props;
    giveBackRemovals = removals.take(officeId, username, role, previousProps, body.props);
    const props = normalizeOfficeProps(body.props, dimensions, previousProps);
    await checkActivityPlacement(previousProps, props, role, () => readPlatformFeatureFlags(client));
    const placementError = changedPropPlacementError(previousProps, props, geometry, standing);
    if (placementError) throw new Error(placementError);
    await keepRevision(client, { officeId, kind: "props", replacedBy: username, always: true });
    const next = await client.query<{ props: unknown; config_version: number }>(
      `UPDATE app_office_props SET config_version = config_version + 1, props = $2::jsonb, updated_at = now()
       WHERE office_id = $1 RETURNING props, config_version`, [officeId, JSON.stringify(props)],
    );
    await client.query("UPDATE app_offices SET last_activity_at = now() WHERE id = $1", [officeId]);
    await client.query("COMMIT");
    propAuthors.forget(officeId);
    return { props: readRoomLayout({ layout: { props: next.rows[0]!.props } }).props, configVersion: next.rows[0]!.config_version, ...layoutMarker(layoutKind) };
  } catch (error) {
    giveBackRemovals();
    if (!(error instanceof OfficePropsVersionConflict)) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
export type OfficePropOpsResult = { configVersion: number; applied: number; conflicts: (PropOpConflict & { changedBy?: string | null })[] };

type PropOpsStorage = NonNullable<ReturnType<typeof officePersistenceDependencies>["store"]>;
type PropOpsChange = { layoutKind: OfficeLayoutKind; people: OfficePersistenceDependencies["people"]; username: string; role: string; ops: PropOp[]; removals: RemovalGuard };
type PropOpsRequest = PropOpsChange & { storage: PropOpsStorage; resolve(result: OfficePropOpsResult): void; reject(error: unknown): void };
const propOpsQueues = new Map<string, { pending: PropOpsRequest[]; running: boolean }>();

/**
 * Merge a member's prop changes into the current props. Unlike saveOfficeProps this
 * does not require the caller to hold the latest version: changes to different props
 * merge, and only a prop someone else changed meanwhile is reported as a conflict.
 *
 * Requests for one office that arrive while a save is running are committed together
 * in a single transaction, so a crowd of editors costs one lock, one validation and one
 * write per batch instead of one each, and waiting requests hold no database connection.
 */
export async function applyOfficePropOps(username: string, officeId: string, value: unknown, isMaintainer = false, dependencies = officePersistenceDependencies()): Promise<OfficePropOpsResult> {
  const storage = dependencies.store;
  if (!storage) throw new Error("Office props require PostgreSQL.");
  const role = await dependencies.role(username, officeId, isMaintainer);
  if (!role) throw new Error("Office not found or access denied.");
  if (typeof value !== "object" || value === null) throw new Error("Office props are invalid.");
  const layoutKind = draftLayoutKind(value);
  const ops = parsePropOps((value as { ops?: unknown }).ops);
  const result = await new Promise<OfficePropOpsResult>((resolve, reject) => {
    let queue = propOpsQueues.get(officeId);
    if (!queue) { queue = { pending: [], running: false }; propOpsQueues.set(officeId, queue); }
    queue.pending.push({ storage, layoutKind, people: dependencies.people, username, role, ops, removals: dependencies.removals ?? officeRemovals, resolve, reject });
    if (!queue.running) { queue.running = true; void drainPropOps(officeId, queue); }
  });
  return result.conflicts.length ? { ...result, conflicts: await propAuthors.named(storage, officeId, result.conflicts) } : result;
}

async function drainPropOps(officeId: string, queue: { pending: PropOpsRequest[]; running: boolean }) {
  try {
    while (queue.pending.length > 0) {
      const storage = queue.pending[0]!.storage;
      const batch = queue.pending.filter((request) => request.storage === storage);
      queue.pending = queue.pending.filter((request) => request.storage !== storage);
      try {
        const results = await runPropOpsTransaction(storage, officeId, batch);
        batch.forEach((request, index) => request.resolve(results[index]!));
      } catch (error) {
        if (batch.length === 1) { batch[0]!.reject(error); continue; }
        // One invalid request must not fail everyone else's save: retry them one by one.
        for (const request of batch) {
          try { request.resolve((await runPropOpsTransaction(storage, officeId, [request]))[0]!); } catch (single) { request.reject(single); }
        }
      }
    }
  } finally {
    queue.running = false;
    if (queue.pending.length === 0) propOpsQueues.delete(officeId);
  }
}

async function runPropOpsTransaction(storage: PropOpsStorage, officeId: string, changes: PropOpsChange[]): Promise<OfficePropOpsResult[]> {
  // Whoever furnishes may stand there. In a shared save nobody may, because each of them could be in the way of another; then it is tried one by one.
  const own = changes.length === 1 ? changes[0]!.username : undefined;
  const standing = (changes.some(change => change.ops.some(op => op.op === "upsert")) && await changes[0]!.people?.(officeId) || []).filter(person => person.username !== own);
  const giveBackRemovals: (() => void)[] = [];
  const client = await storage.connect();
  try {
    await client.query("BEGIN");
    // A switch must not change the map between a placement check and its commit. Lock map before props, on this connection.
    const geometry = await officeMapGeometry(client, officeId);
    const dimensions = geometry.dimensions;
    await client.query(
      `INSERT INTO app_office_props(office_id, config_version, props)
       VALUES ($1, 1, COALESCE((SELECT config #> '{layout,props}' FROM app_office_map_layouts WHERE office_id = $1), '[]'::jsonb))
       ON CONFLICT (office_id) DO NOTHING`, [officeId],
    );
    const current = await client.query<{ props: unknown; config_version: number }>(
      "SELECT props, config_version FROM app_office_props WHERE office_id = $1 FOR UPDATE", [officeId],
    );
    const row = current.rows[0]!;
    await checkDraftLayout(client, officeId, changes.map(change => change.layoutKind));
    const previousProps = readRoomLayout({ layout: { props: row.props } }).props;
    let state = previousProps;
    const results: { applied: number; conflicts: PropOpConflict[] }[] = [];
    let applied = 0;
    for (const change of changes) {
      const merged = mergePropOps(state, change.ops);
      await checkActivityPlacement(state, merged.next as RoomLayoutProp[], change.role, () => readPlatformFeatureFlags(client));
      giveBackRemovals.push(change.removals.take(officeId, change.username, change.role, state, merged.next));
      state = merged.next as RoomLayoutProp[];
      applied += merged.applied;
      results.push({ applied: merged.applied, conflicts: merged.conflicts });
    }
    if (applied === 0) {
      await client.query("ROLLBACK");
      return results.map((result) => ({ ...result, configVersion: row.config_version }));
    }
    if (state.length > MAX_OFFICE_PROPS) throw new Error(`Office props limit exceeded (maximum ${MAX_OFFICE_PROPS.toLocaleString()}).`);
    // The merged result goes through the same validation as a full save.
    const props = normalizeOfficeProps(state, dimensions, previousProps);
    const placementError = changedPropPlacementError(previousProps, props, geometry, standing);
    if (placementError) throw new Error(placementError);
    const people = [...new Set(changes.map((change) => change.username))];
    await keepRevision(client, { officeId, kind: "props", replacedBy: people.length === 1 ? people[0]! : `${people[0]} and ${people.length - 1} more`, always: applied >= LARGE_CHANGE_ITEMS });
    const next = await client.query<{ config_version: number }>(
      `UPDATE app_office_props SET config_version = config_version + 1, props = $2::jsonb, updated_at = now()
       WHERE office_id = $1 RETURNING config_version`, [officeId, JSON.stringify(props)],
    );
    await client.query("UPDATE app_offices SET last_activity_at = now() WHERE id = $1", [officeId]);
    await client.query("COMMIT");
    changes.forEach((change, index) => propAuthors.note(officeId, change.username, change.ops, results[index]!.conflicts));
    return results.map((result) => ({ ...result, configVersion: next.rows[0]!.config_version }));
  } catch (error) {
    for (const giveBack of giveBackRemovals.reverse()) giveBack();
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
const officeActivityWriteAt = new Map<string, number>();
const activityWriteIntervalMs = 60 * 60 * 1000;

export async function createOffice(username: string, nameValue: unknown): Promise<OfficeSummary> {
  if (!database) throw new Error("Office management requires PostgreSQL.");
  const name = typeof nameValue === "string" ? nameValue.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 64) throw new Error("Office name must be 2–64 characters.");
  const result = await database.query<{ id: string; name: string; owner_username: string }>(
    "INSERT INTO app_offices(name, owner_username) VALUES ($1, $2) RETURNING id, name, owner_username",
    [name, username],
  );
  const office = result.rows[0];
  return { id: office.id, name: office.name, ownerUsername: office.owner_username, role: "owner" };
}

/** New offices have no stored map until their generated starter layout is saved. */
export async function isOfficeMapInitialized(officeId: string): Promise<boolean> {
  if (!database) throw new Error("Office maps require PostgreSQL.");
  const result = await database.query("SELECT 1 FROM app_office_map_layouts WHERE office_id = $1", [officeId]);
  return result.rows.length > 0;
}

/** New offices have no props row until their generated starter props are saved. */
export async function isOfficePropsInitialized(officeId: string): Promise<boolean> {
  if (!database) throw new Error("Office props require PostgreSQL.");
  const result = await database.query("SELECT 1 FROM app_office_props WHERE office_id = $1", [officeId]);
  return result.rows.length > 0;
}

export async function markOfficeActive(officeId: string, now = Date.now()) {
  if (!database) return;
  if (now - (officeActivityWriteAt.get(officeId) ?? 0) < activityWriteIntervalMs) return;
  officeActivityWriteAt.set(officeId, now);
  await database.query("UPDATE app_offices SET last_activity_at = $2 WHERE id = $1", [officeId, new Date(now)]);
}

export async function listOffices(username: string, isMaintainer = false): Promise<OfficeSummary[]> {
  if (!database) return [];
  const result = await database.query<{
    id: string; name: string; owner_username: string; membership_role: "admin" | "user" | null;
  }>(
    `SELECT offices.id, offices.name, offices.owner_username,
      memberships.role AS membership_role
    FROM app_offices offices
    LEFT JOIN app_office_memberships memberships
      ON memberships.office_id = offices.id AND memberships.username = $1
    WHERE offices.archived_at IS NULL
      AND ($2::boolean OR offices.owner_username = $1 OR memberships.username IS NOT NULL)
    ORDER BY offices.created_at DESC`,
    [username, isMaintainer],
  );
  return result.rows.map((office) => ({
    id: office.id,
    name: office.name,
    ownerUsername: office.owner_username.startsWith("former:") ? "Former owner" : office.owner_username,
    role: isMaintainer ? "maintainer" : office.owner_username === username ? "owner" : office.membership_role ?? "user",
  }));
}

/** Pass the client of a running transaction to read the role under its locks. */
export async function getOfficeRole(username: string, officeId: string, isMaintainer = false, store: Pick<Pool, "query"> | null = database): Promise<OfficeRole | null> {
  if (!store) return null;
  const result = await store.query<{
    owner_username: string; membership_role: "admin" | "user" | null;
  }>(
    `SELECT offices.owner_username, memberships.role AS membership_role
    FROM app_offices offices
    LEFT JOIN app_office_memberships memberships
      ON memberships.office_id = offices.id AND memberships.username = $2
    WHERE offices.id = $1 AND offices.archived_at IS NULL`,
    [officeId, username],
  );
  const office = result.rows[0];
  if (!office) return null;
  if (isMaintainer) return "maintainer";
  if (office.owner_username === username) return "owner";
  return office.membership_role;
}

export async function getOfficeMapLayout(username: string, officeId: string, isMaintainer = false) {
  if (!database) throw new Error("Office maps require PostgreSQL.");
  const role = await getOfficeRole(username, officeId, isMaintainer);
  if (!role) throw new Error("Office not found or access denied.");
  return readOfficeMapProjection(database, officeId);
}

/** Saves the map exactly as given: what it leaves out is gone, which is how an older version comes back. `complete` may fill in what the sender does not know. */
export async function saveOfficeMapLayout(actor: string, isMaintainer: boolean, officeId: string, value: unknown, dependencies = officePersistenceDependencies(), complete = (sent: Record<string, unknown>, _stored: RoomLayout) => sent): Promise<{ config: unknown; configVersion: number; desksVersion: number }> {
  const storage = dependencies.store;
  if (!storage) throw new Error("Office maps require PostgreSQL.");
  const role = await dependencies.role(actor, officeId, isMaintainer);
  if (!role) throw new Error("Office not found or access denied.");
  if (!["owner", "admin", "maintainer"].includes(role)) throw new Error("Only office owners, admins, and maintainers can edit the map.");
  if (typeof value !== "object" || value === null || !("layout" in value)) throw new Error("Map layout is invalid.");
  const layoutKind = draftLayoutKind(value);
  const expectedVersion = (value as { configVersion?: unknown }).configVersion;
  if (!Number.isInteger(expectedVersion) || Number(expectedVersion) < 1) throw new Error("Office map version is invalid.");
  const rawLayout = (value as { layout?: unknown }).layout;
  if (typeof rawLayout !== "object" || rawLayout === null) throw new Error("Map layout is invalid.");
  const previousResult = await storage.query<{ config: unknown }>("SELECT config FROM app_office_map_layouts WHERE office_id = $1", [officeId]);
  const previousLayout = readRoomLayout(previousResult.rows[0]?.config);
  const raw = complete(rawLayout as Record<string, unknown>, previousLayout);
  if (raw.dimensions !== undefined) {
    const dimensions = typeof raw.dimensions === "object" && raw.dimensions !== null ? raw.dimensions as Record<string, unknown> : null;
    if (!dimensions || !Number.isFinite(dimensions.width) || !Number.isFinite(dimensions.depth) || Number(dimensions.width) < 40 || Number(dimensions.depth) < 40 || Number(dimensions.width) > 1000 || Number(dimensions.depth) > 1000) throw new Error("Map dimensions must be between 40 and 1000 m.");
  }
  for (const field of ["props", "zones", "walls", "doors", "floors", "roadways"] as const) {
    if (raw[field] !== undefined && (!Array.isArray(raw[field]) || raw[field].length > MAP_LIMITS[field])) {
      throw new Error(`Map ${field} limit exceeded.`);
    }
  }
  const rawRoadways = Array.isArray(raw.roadways) ? raw.roadways : [];
  if (rawRoadways.some((item) => typeof item !== "object" || item === null || typeof (item as Record<string, unknown>).id !== "string"
      || ![(item as Record<string, unknown>).x, (item as Record<string, unknown>).z, (item as Record<string, unknown>).width, (item as Record<string, unknown>).depth].every(Number.isFinite)
      || Number((item as Record<string, unknown>).width) < 1 || Number((item as Record<string, unknown>).depth) < 1)) {
    throw new Error("Map contains unsupported or malformed roadways.");
  }
  const wallInputs = Array.isArray(raw.walls) ? raw.walls : [];
  if (wallInputs.some((item) => typeof item === "object" && item !== null && "asset" in item && !ROOM_WALL_MODEL_ASSETS.some((asset) => asset === item.asset))) throw new Error("This wall model is not supported.");
  if (wallInputs.some((item) => typeof item === "object" && item !== null && "color" in item && (typeof item.color !== "string" || !/^#[0-9a-f]{6}$/i.test(item.color)))) throw new Error("Wall color must be a hex color.");
  const doorInputs = Array.isArray(raw.doors) ? raw.doors : [];
  if (doorInputs.some((item) => typeof item === "object" && item !== null && "asset" in item && !ROOM_DOOR_FRAME_ASSETS.some((asset) => asset === item.asset))) throw new Error("This doorway model is not supported.");
  // Props have their own persistence endpoint/table. Map drafts can carry an
  // old or partial props array, so never validate or persist that client copy
  // as part of a map save.
  const layout: RoomLayout = { ...readRoomLayout({ layout: raw }), props: [] };
  if (layout.zones.length !== (Array.isArray(raw.zones) ? raw.zones.length : 0) ||
      layout.walls.length !== (Array.isArray(raw.walls) ? raw.walls.length : 0) ||
      layout.doors.length !== (Array.isArray(raw.doors) ? raw.doors.length : 0) ||
      (layout.floors?.length ?? 0) !== (Array.isArray(raw.floors) ? raw.floors.length : 0) ||
      (raw.ground != null && !layout.ground)) {
    throw new Error("Map contains unsupported or malformed items.");
  }
  if (raw.spawnPoint !== undefined && !layout.spawnPoint) throw new Error("Spawn point is invalid.");
  const mapSize = layout.dimensions ?? DEFAULT_MAP_SIZE;
  const { width: mapWidth, depth: mapDepth } = mapSize;
  const inside = (x: number, z: number, width = 0, depth = 0) =>
    Math.abs(x) + width / 2 <= mapWidth / 2 && Math.abs(z) + depth / 2 <= mapDepth / 2;
  if (layout.zones.some((zone) => zone.width < 1 || zone.depth < 1 || !inside(zone.x, zone.z, zone.width, zone.depth))) throw new Error(`A zone is outside the ${mapWidth} × ${mapDepth} m office boundary.`);
  if (layout.walls.some((wall) => !inside(wall.x, wall.z, wall.axis === "horizontal" ? wall.length : wall.thickness, wall.axis === "vertical" ? wall.length : wall.thickness))) throw new Error(`A wall is outside the ${mapWidth} × ${mapDepth} m office boundary.`);
  // Painted ground may hang over the edge, as a river does; what lies beside the map altogether is a mistake.
  if (layout.floors?.some((floor) => isFloorOutsideMap(floor, mapSize))) throw new Error(`A floor is outside the ${mapWidth} × ${mapDepth} m office boundary.`);
  if (layout.roadways?.some((road) => !inside(road.x, road.z, road.width, road.depth))) throw new Error(`A road is outside the ${mapWidth} × ${mapDepth} m office boundary.`);
  if (layout.doors.some((door) => { const wall = layout.walls.find((entry) => entry.id === door.wallId); return !wall || Math.abs(door.offset) + door.width / 2 > wall.length / 2; })) throw new Error("A doorway must fit entirely within its wall.");
  // Before anything that works out where people can walk: hostile floors would hold up every office.
  if (isTerrainTooDetailed(layout)) throw new Error("The ground of this map has too many overlapping floors, hills or ponds. Use fewer or larger ones.");
  const world = campusWorldFromConfig({ version: 1, layout }), [blocked] = newlyBlockedEntrances(layout, previousLayout, world);
  if (blocked) throw new Error(`This room entrance is blocked: ${layout.zones.find((zone) => zone.id === blocked.zoneId)?.name ?? blocked.zoneId}. Keep walls, water, hills without steps and the map edge away from its door, or choose a different door wall.`);
  const arrivalProblem = spawnProblem(layout, world);
  if (arrivalProblem) throw new Error(arrivalProblem);
  const client = await storage.connect();
  try {
    await client.query("BEGIN");
    // Materialize the default version under the same transaction so concurrent
    // first saves serialize just like edits to an existing map.
    await client.query(
      `INSERT INTO app_office_map_layouts(office_id, config_version, config, updated_at)
       VALUES ($1, 1, $2::jsonb, now()) ON CONFLICT (office_id) DO NOTHING`,
      [officeId, JSON.stringify(EMPTY_OFFICE_MAP)],
    );
    const current = await client.query<{ config: unknown; config_version: number }>(
      "SELECT config, config_version FROM app_office_map_layouts WHERE office_id = $1 FOR UPDATE",
      [officeId],
    );
    const currentRow = current.rows[0]!;
    await checkDraftLayout(client, officeId, [layoutKind]);
    if (currentRow.config_version !== Number(expectedVersion)) {
      const savedProps = await client.query<{ props: unknown }>(
        "SELECT props FROM app_office_props WHERE office_id = $1", [officeId],
      );
      const latestConfig = savedProps.rows[0]
        ? mergeOfficeProps(currentRow.config, readRoomLayout({ layout: { props: savedProps.rows[0].props } }).props)
        : currentRow.config;
      const changedBy = await lastMapEditor(client, officeId);
      await client.query("ROLLBACK");
      throw new OfficeMapVersionConflict({ config: { ...latestConfig as object, ...layoutMarker(layoutKind) }, configVersion: currentRow.config_version, changedBy });
    }
    // Serialize against props saves and use the latest server-owned props when
    // writing the map document. This prevents an older map draft (or one with
    // an empty props array) from wiping props that other members already saved.
    const savedProps = await client.query<{ props: unknown }>(
      "SELECT props FROM app_office_props WHERE office_id = $1 FOR UPDATE", [officeId],
    );
    const currentLayout = readRoomLayout(currentRow.config);
    const latestProps = savedProps.rows[0]
      ? readRoomLayout({ layout: { props: savedProps.rows[0].props } }).props
      : currentLayout.props;
    const cutOff = countPropsCutOff(latestProps, currentLayout.dimensions ?? DEFAULT_MAP_SIZE, mapSize);
    if (cutOff > 0) throw new Error(`${cutOff.toLocaleString("en")} ${cutOff === 1 ? "item stands" : "items stand"} outside the ${mapWidth} × ${mapDepth} m office boundary. Move or remove ${cutOff === 1 ? "it" : "them"} first.`);
    await assertDeskMembership(client, officeId, actor, isMaintainer, true);
    const canonicalLayout = await reconcileOfficeDesks(client, officeId, layout);
    await keepRevision(client, { officeId, kind: "map", replacedBy: actor, always: true });
    const persistedConfig = { version: 1, layout: { ...canonicalLayout, props: latestProps } };
    const result = await client.query<{ config: unknown; config_version: number; desks_version: number }>(
      `UPDATE app_office_map_layouts
       SET config_version = config_version + 1, config = $2::jsonb, updated_at = now()
       WHERE office_id = $1 RETURNING config, config_version, desks_version`,
      [officeId, JSON.stringify(persistedConfig)],
    );
    await client.query("UPDATE app_offices SET last_activity_at = now() WHERE id = $1", [officeId]);
    await client.query("COMMIT");
    return { config: { ...result.rows[0]!.config as object, ...layoutMarker(layoutKind) }, configVersion: result.rows[0]!.config_version, desksVersion: desksVersionOf(result.rows[0]) };
  } catch (error) {
    if (!(error instanceof OfficeMapVersionConflict)) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function claimOfficeDeskZone(username: string, officeId: string, zoneId: string) {
  return new DeskRepository().change(username, officeId, { zoneId }, true);
}

export async function unclaimOfficeDeskZone(username: string, officeId: string, zoneId: string) {
  return new DeskRepository().change(username, officeId, { zoneId }, false);
}

export async function getOfficeMembers(username: string, officeId: string, isMaintainer = false) {
  if (!database) throw new Error("Office management requires PostgreSQL.");
  const role = await getOfficeRole(username, officeId, isMaintainer);
  if (!role) throw new Error("Office not found or access denied.");
  const officeResult = await database.query<{ name: string; owner_username: string; nickname: string | null }>(
    `SELECT offices.name, offices.owner_username, users.nickname
    FROM app_offices offices LEFT JOIN app_users users ON users.username = offices.owner_username
    WHERE offices.id = $1 AND offices.archived_at IS NULL`,
    [officeId],
  );
  const office = officeResult.rows[0];
  if (!office) throw new Error("Office not found.");
  const members = await database.query<{ username: string; nickname: string | null; role: "admin" | "user"; joined_at: Date }>(
    `SELECT memberships.username, users.nickname, memberships.role, memberships.joined_at
    FROM app_office_memberships memberships LEFT JOIN app_users users ON users.username = memberships.username
    WHERE memberships.office_id = $1 ORDER BY memberships.role, memberships.username`,
    [officeId],
  );
  const formerOwner = office.owner_username.startsWith("former:");
  const ownerUsername = formerOwner ? "Former owner" : office.owner_username;
  const ownerDisplayName = formerOwner ? ownerUsername : office.nickname?.trim() || ownerUsername;
  return {
    office: { id: officeId, name: office.name, ownerUsername, role },
    members: [{ username: ownerUsername, displayName: ownerDisplayName, role: "owner", joinedAt: null }, ...members.rows.map((member) => ({
      username: member.username,
      displayName: member.nickname?.trim() || member.username,
      role: member.role,
      joinedAt: member.joined_at.toISOString(),
    }))],
  };
}

export async function listInvites(username: string): Promise<OfficeInviteSummary[]> {
  if (!database) return [];
  const result = await database.query<{
    id: string; office_id: string; office_name: string; created_by: string; role: "admin" | "user"; expires_at: Date;
  }>(
    `SELECT invites.id, invites.office_id, offices.name AS office_name, invites.created_by, invites.role, invites.expires_at
    FROM app_office_invites invites JOIN app_offices offices ON offices.id = invites.office_id
    WHERE invites.invited_username = $1
      AND invites.accepted_at IS NULL AND invites.revoked_at IS NULL
      AND invites.expires_at > now() AND offices.archived_at IS NULL
    ORDER BY invites.created_at DESC`,
    [username],
  );
  return result.rows.map((invite) => ({
    id: invite.id, officeId: invite.office_id, officeName: invite.office_name,
    inviter: invite.created_by, role: invite.role, expiresAt: invite.expires_at.toISOString(),
  }));
}

export async function createOfficeInvite(
  actor: string,
  isMaintainer: boolean,
  officeId: string,
  invitedUsernameValue: unknown,
  roleValue: unknown,
) {
  if (!database) throw new Error("Office management requires PostgreSQL.");
  const invitedUsername = typeof invitedUsernameValue === "string" ? invitedUsernameValue.trim().toLowerCase() : null;
  const role = roleValue === "admin" ? "admin" : "user";
  if (invitedUsernameValue !== undefined && (!invitedUsername || !/^[a-z0-9_.-]{3,24}$/.test(invitedUsername))) {
    throw new Error("Enter a valid account username, or leave it blank to create a one-time invite link.");
  }
  const token = randomBytes(32).toString("base64url");
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    // Under the locks: an admin who is being removed must not leave a new link behind.
    await lockOfficeMembers(client, officeId);
    const actorRole = await getOfficeRole(actor, officeId, isMaintainer, client);
    if (!actorRole || !["owner", "admin", "maintainer"].includes(actorRole)) throw new Error("You cannot invite members to this office.");
    if (role === "admin" && !["owner", "maintainer"].includes(actorRole)) throw new Error("Only the owner or maintainer can invite an admin.");
    if (invitedUsername) {
      const user = await client.query("SELECT 1 FROM app_users WHERE username = $1", [invitedUsername]);
      if (user.rowCount === 0) throw new Error("No account uses that username yet.");
      if (await getOfficeRole(invitedUsername, officeId, false, client)) throw new Error("That account is already an office member.");
      await client.query(
        "UPDATE app_office_invites SET revoked_at = now() WHERE office_id = $1 AND invited_username = $2 AND accepted_at IS NULL AND revoked_at IS NULL",
        [officeId, invitedUsername],
      );
    }
    const result = await client.query<{ id: string; expires_at: Date }>(
      `INSERT INTO app_office_invites(office_id, invited_username, role, token_hash, created_by, expires_at)
      VALUES ($1, $2, $3, $4, $5, now() + interval '7 days') RETURNING id, expires_at`,
      [officeId, invitedUsername, role, tokenHash(token), actor],
    );
    await client.query("UPDATE app_offices SET last_activity_at = now() WHERE id = $1", [officeId]);
    await recordAuditEvent(client, {
      actorUsername: actor, action: "office_invite.issued", targetType: "office", targetId: officeId,
      metadata: { role, inviteType: invitedUsername ? "account" : "link" },
    });
    await client.query("COMMIT");
    return { id: result.rows[0].id, token, role, expiresAt: result.rows[0].expires_at.toISOString() };
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function acceptOfficeInvite(username: string, tokenValue: unknown) {
  if (!database) throw new Error("Office management requires PostgreSQL.");
  const inviteId = typeof tokenValue === "number" && Number.isSafeInteger(tokenValue) && tokenValue > 0
    ? String(tokenValue)
    : typeof tokenValue === "string" && /^\d{1,19}$/.test(tokenValue) && BigInt(tokenValue) <= 9223372036854775807n
      ? tokenValue
      : null;
  const token = typeof tokenValue === "string" && !inviteId && tokenValue.length >= 30 && tokenValue.length <= 100 ? tokenValue : null;
  if (!inviteId && !token) throw new DeadLinkError();
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    // Which office, before the invitation itself is locked: a removal locks the office first and then ends its invitations.
    const lookup = [token ? tokenHash(token) : null, inviteId, username];
    const target = await client.query<{ office_id: string }>(
      "SELECT office_id FROM app_office_invites WHERE ($1::text IS NOT NULL AND token_hash = $1) OR ($2::bigint IS NOT NULL AND id = $2 AND invited_username = $3)", lookup);
    if (target.rows[0]) await lockOfficeMembers(client, target.rows[0].office_id);
    const inviteResult = await client.query<{
      id: string; office_id: string; invited_username: string | null; role: "admin" | "user";
    }>(
      `SELECT id, office_id, invited_username, role FROM app_office_invites
      WHERE (($1::text IS NOT NULL AND token_hash = $1) OR ($2::bigint IS NOT NULL AND id = $2 AND invited_username = $3))
        AND (invited_username IS NULL OR invited_username = $3)
        AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now()
      FOR UPDATE`,
      lookup,
    );
    const invite = inviteResult.rows[0];
    if (!invite || (invite.invited_username && invite.invited_username !== username)) {
      const officeId = await officeOfMember(client, { kind: "join", token }, username);
      if (!officeId) throw new DeadLinkError();
      await client.query("COMMIT");
      return officeId;
    }
    const officeResult = await client.query<{ owner_username: string; archived_at: Date | null }>(
      "SELECT owner_username, archived_at FROM app_offices WHERE id = $1",
      [invite.office_id],
    );
    const office = officeResult.rows[0];
    if (!office || office.archived_at) throw new DeadLinkError();
    const role = await getOfficeRole(username, invite.office_id, false, client);
    // A link for one person waits for a new person. People of the office who only try it do not use it up.
    if (!invite.invited_username && role && !(role === "user" && invite.role === "admin")) { await client.query("COMMIT"); return invite.office_id; }
    if (office.owner_username !== username) {
      const joined = await client.query<{ created: boolean }>(
        `INSERT INTO app_office_memberships(office_id, username, role, added_by)
        VALUES ($1, $2, $3, (SELECT created_by FROM app_office_invites WHERE id = $4))
        ON CONFLICT (office_id, username) DO UPDATE SET role =
          CASE WHEN app_office_memberships.role = 'admin' THEN 'admin' ELSE EXCLUDED.role END
        RETURNING xmax = 0 AS created`,
        [invite.office_id, username, invite.role, invite.id],
      );
      if (joined.rows[0]?.created) await recordAuditEvent(client, { actorUsername: username, action: "office_member.joined", targetType: "account", targetId: username, metadata: { officeId: invite.office_id, via: invite.invited_username ? "invite" : "invite_link" } });
    }
    await client.query("UPDATE app_office_invites SET accepted_at = now(), accepted_by_username = $2 WHERE id = $1", [invite.id, username]);
    await client.query("UPDATE app_offices SET last_activity_at = now() WHERE id = $1", [invite.office_id]);
    await client.query("COMMIT");
    return invite.office_id;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function setOfficeMemberRole(actor: string, isMaintainer: boolean, officeId: string, target: string, nextRole: unknown) {
  if (!database) throw new Error("Office management requires PostgreSQL.");
  if (nextRole !== "admin" && nextRole !== "user") throw new Error("Role must be admin or user.");
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    await lockOfficeMembers(client, officeId);
    const actorRole = await getOfficeRole(actor, officeId, isMaintainer, client);
    if (!actorRole) throw new Error("Office not found or access denied.");
    if (actorRole === "user") throw new Error("You cannot manage office roles.");
    const current = await getOfficeRole(target, officeId, false, client);
    if (!current || current === "owner") throw new Error("The office owner cannot be changed as a member.");
    if (nextRole === "admin" && !["owner", "maintainer"].includes(actorRole)) throw new Error("Only the owner or maintainer can appoint an admin.");
    if (current === "admin" && !["owner", "maintainer"].includes(actorRole)) throw new Error("Only the owner or maintainer can change an admin.");
    if (current === nextRole) { await client.query("COMMIT"); return; }
    await client.query("UPDATE app_office_memberships SET role = $3 WHERE office_id = $1 AND username = $2", [officeId, target, nextRole]);
    await client.query("UPDATE app_offices SET last_activity_at = now() WHERE id = $1", [officeId]);
    await recordAuditEvent(client, {
      actorUsername: actor, action: "office_member.role_changed", targetType: "account", targetId: target,
      metadata: { officeId, fromRole: current, toRole: nextRole },
    });
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function removeOfficeMember(actor: string, isMaintainer: boolean, officeId: string, target: string) {
  if (!database) throw new Error("Office management requires PostgreSQL.");
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    // Under the locks: somebody who is made the owner at the same moment must not be removed.
    await lockOfficeMembers(client, officeId);
    const actorRole = await getOfficeRole(actor, officeId, isMaintainer, client);
    if (!actorRole) throw new Error("Office not found or access denied.");
    if (actorRole === "user" && actor !== target) throw new Error("You can only leave the office yourself.");
    const targetRole = await getOfficeRole(target, officeId, false, client);
    if (!targetRole || targetRole === "owner") throw new Error("The office owner cannot be removed.");
    if (targetRole === "admin" && !["owner", "maintainer"].includes(actorRole)) throw new Error("Only the owner or maintainer can remove an admin.");
    await client.query("DELETE FROM app_office_memberships WHERE office_id = $1 AND username = $2", [officeId, target]);
    await client.query("UPDATE app_office_desks SET owner_username = NULL, updated_at = now() WHERE office_id = $1 AND owner_username = $2 AND retired_at IS NULL", [officeId, target]);
    const map = await client.query<{ config: unknown }>("SELECT config FROM app_office_map_layouts WHERE office_id = $1", [officeId]);
    if (map.rows[0]) await persistDeskProjection(client, officeId, map.rows[0].config);
    await client.query("UPDATE app_offices SET last_activity_at = now() WHERE id = $1", [officeId]);
    // Somebody who leaves alone keeps the links of the others working; somebody who was removed must not return with one.
    const revokedLinks = actor === target ? 0 : await revokeWaysBack(client, officeId, target);
    await recordAuditEvent(client, {
      actorUsername: actor, action: "office_member.removed", targetType: "account", targetId: target,
      metadata: { officeId, previousRole: targetRole, revokedLinks },
    });
    await client.query("COMMIT");
    return { revokedLinks };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateOfficeName(actor: string, isMaintainer: boolean, officeId: string, nameValue: unknown) {
  if (!database) throw new Error("Office management requires PostgreSQL.");
  const actorRole = await getOfficeRole(actor, officeId, isMaintainer);
  if (actorRole !== "owner" && actorRole !== "maintainer") throw new Error("Only the owner or maintainer can change the office name.");
  const name = typeof nameValue === "string" ? nameValue.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 64) throw new Error("Office name must be 2–64 characters.");
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query<{ name: string }>("SELECT name FROM app_offices WHERE id = $1 AND archived_at IS NULL FOR UPDATE", [officeId]);
    if (!current.rows[0]) throw new Error("Office not found.");
    const previousName = current.rows[0].name;
    await client.query("UPDATE app_offices SET name = $2, last_activity_at = now() WHERE id = $1", [officeId, name]);
    if (previousName !== name) {
      await recordAuditEvent(client, { actorUsername: actor, action: "office.renamed", targetType: "office", targetId: officeId });
    }
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  return name;
}
