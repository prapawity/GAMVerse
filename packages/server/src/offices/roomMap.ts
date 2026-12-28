import {
  buildMapPropsPatch, isPositionWalkable, readRoomLayout, type DeskAssignmentFence, type MapPropsPatch,
  type PlayerState, type RoomLayoutZone, type WorldConfig,
} from "@gammyverse/shared";
import { realtimeRuntimeMetrics } from "../infra/realtimeRuntimeMetrics.js";
import { affectedDeskOwners } from "./deskAssignmentNotices.js";
import type { DeskMessages } from "./deskMessages.js";
import type { Journeys } from "./journeys.js";
import { classifyMapChange } from "./mapChangeImpact.js";
import { worldForVehicle } from "./officeVehicles.js";
import { findAccessibleSpawn } from "./privateMovement.js";
import { RoomSeatIndex } from "./roomSeatIndex.js";
import type { FreePlaceSearch, ShutIn } from "./shutIn.js";

const DESK_MAP_CHANGED_LABEL = "The office desk map changed. Choose your desk again.";
export type DeskUpdate = { id: string; name: string; ownerUsername: string | null };
type Projection = { config: unknown; configVersion: number; desksVersion: number };
type MapEffects = {
  players: ReadonlyMap<string, PlayerState>;
  ghosts: ReadonlyMap<string, boolean>;
  desks?: Pick<DeskMessages, "invalidateAll">;
  journeys: Pick<Journeys, "toDesks" | "cancel">;
  shutIn: Pick<ShutIn, "free" | "mapChanged">;
  invalidateNavigation(): void;
  seatsChanged(): void;
  privacyChanged(): void;
  assignment(): DeskAssignmentFence | undefined;
  releaseAssignment(operationId: string): void;
  refreshCollision(): void;
  vehicleId(propId: string): string | undefined;
  exited(id: string): void;
  updateWorld(geometryChanged: boolean, zoneIds: Set<string>): number;
  world(): WorldConfig;
  freePlace(id: string, player: PlayerState): FreePlaceSearch;
  noPlace(id: string): void;
};

function parseLayout(config: unknown) {
  realtimeRuntimeMetrics.increment("mapParses");
  return readRoomLayout(config);
}

/** A geometry save, a furniture save and a desk assignment advance different counters. */
export class RoomMap {
  config: unknown = { version: 1, layout: { version: 1, props: [], zones: [], walls: [], doors: [] } };
  configVersion = 1;
  desksVersion = 1;
  /** Counts broadcasts, including props-only changes that keep the same configVersion. */
  revision = 0;
  layout = parseLayout(this.config);
  seats = new RoomSeatIndex(this.layout.props);

  open(saved?: Projection) {
    if (saved) {
      this.configVersion = saved.configVersion;
      this.desksVersion = saved.desksVersion;
      this.config = saved.config;
    }
    this.layout = parseLayout(this.config);
    this.seats = new RoomSeatIndex(this.layout.props);
  }

  message() {
    return { config: this.config, configVersion: this.configVersion, desksVersion: this.desksVersion, revision: this.revision };
  }

  updateDesk(update: DeskUpdate) {
    const zone = this.layout.zones.find(entry => entry.id === update.id && entry.kind === "private");
    if (!zone) return;
    const nextZone = { ...zone, name: update.name };
    if (update.ownerUsername) nextZone.ownerUsername = update.ownerUsername;
    else delete nextZone.ownerUsername;
    this.layout = { ...this.layout, zones: this.layout.zones.map(entry => entry.id === update.id ? nextZone : entry) };
    const config = typeof this.config === "object" && this.config !== null && "layout" in this.config ? this.config : { version: 1 };
    this.config = { ...config, layout: this.layout };
    return nextZone;
  }

  /** Re-check the desk after the asynchronous assignment lookup. An unlocked desk needs no media grant. */
  canReturnToDesk(username: string, zone: RoomLayoutZone, locks: ReadonlySet<string>, canEnter: (zoneId: string) => boolean) {
    const current = this.layout.zones.find(entry => entry.id === zone.id && entry.kind === "private");
    return !!current && current.ownerUsername === username && current.x === zone.x && current.z === zone.z
      && (!locks.has(current.id) || canEnter(current.id));
  }

  apply({ config, configVersion, desksVersion }: Projection, effects: MapEffects) {
    if (configVersion < this.configVersion || desksVersion < this.desksVersion) return;
    const previousConfig = this.config;
    const next = parseLayout(config);
    const impact = classifyMapChange(this.layout, next);
    this.configVersion = configVersion;
    this.desksVersion = desksVersion;
    // A moved decoration must not cancel everyone's walks.
    if (impact.navigationChanged) {
      effects.invalidateNavigation();
      effects.desks?.invalidateAll({ status: "cancelled", message: DESK_MAP_CHANGED_LABEL });
    }
    realtimeRuntimeMetrics.increment("mapApplies");
    const affectedOwners = affectedDeskOwners(this.layout, next);
    this.config = config;
    this.layout = next;
    if (impact.seatsChanged) {
      this.seats = new RoomSeatIndex(next.props);
      effects.seatsChanged();
    }
    effects.privacyChanged();
    const assignment = effects.assignment();
    if (assignment && desksVersion >= assignment.newConfigVersion) effects.releaseAssignment(assignment.operationId);
    if (impact.navigationChanged) {
      for (const { sessionId, zoneId } of effects.journeys.toDesks()) {
        const zone = this.layout.zones.find(item => item.id === zoneId);
        if (zone?.ownerUsername !== effects.players.get(sessionId)?.username) effects.journeys.cancel(sessionId, DESK_MAP_CHANGED_LABEL);
      }
    }
    effects.refreshCollision();
    detachMissingVehicles(effects);
    const worldVersion = effects.updateWorld(impact.worldGeometryChanged, new Set(this.layout.zones.map(zone => zone.id)));
    const relocatedPlayers = this.reconcilePeople(effects, impact.worldGeometryChanged, worldVersion);
    return { impact, affectedOwners, relocatedPlayers, previousConfig };
  }

  private reconcilePeople(effects: MapEffects, changed: boolean, version: number) {
    let relocated = 0;
    for (const [id, player] of effects.players) {
      if (changed) player.worldVersion = version;
      if (player.sittingPropId && !this.seats.has(player.sittingPropId)) player.sittingPropId = "";
      if (!changed || effects.ghosts.get(id) === true || isPositionWalkable(player, worldForVehicle(player, effects.world()))) continue;
      relocated++;
      // Step aside on the same ground first, falling back to an accessible spawn.
      if (effects.shutIn.free(id, player, "placed")) continue;
      const { others, world } = effects.freePlace(id, player);
      const spawn = findAccessibleSpawn(others, world);
      if (!spawn) {
        player.presence = "away";
        effects.noPlace(id);
        continue;
      }
      player.x = spawn.x;
      player.z = spawn.z;
    }
    if (changed) effects.shutIn.mapChanged();
    return relocated;
  }

  /** A patch is only an optimization. If it cannot be built, deliver the full map. */
  nextPatch(previousConfig: unknown): MapPropsPatch | null {
    const baseRevision = this.revision++;
    let patch: MapPropsPatch | null;
    try { patch = buildMapPropsPatch(previousConfig, this.config, baseRevision, this.revision, this.configVersion); }
    catch { return null; }
    if (patch) realtimeRuntimeMetrics.increment("mapPropsPatches");
    return patch;
  }
}

function detachMissingVehicles(effects: MapEffects) {
  let detached = false;
  for (const [id, player] of effects.players) {
    if (!player.vehiclePropId) continue;
    const mapped = effects.vehicleId(player.vehiclePropId);
    if (mapped && (!player.vehicleId || mapped === player.vehicleId)) continue;
    if (player.vehicleId) effects.exited(id);
    player.vehicleId = "";
    player.vehicleMode = "";
    player.vehiclePropId = "";
    player.vehiclePropX = player.x;
    player.vehiclePropZ = player.z;
    player.vehiclePropRotation = player.rotation;
    detached = true;
  }
  if (detached) effects.refreshCollision();
}
