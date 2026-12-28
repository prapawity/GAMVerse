import {
  ghostCollisionWorld, movePlayer, resolvePlayerFacing, zoneAtWithExitMargin,
  type PlayerState, type RoomLayoutZone, type WorldConfig,
} from "@gammyverse/shared";
import type { FollowPeople } from "./followPeople.js";
import { movementBlockedByProps } from "./ghostCollision.js";
import type { Journeys } from "./journeys.js";
import type { AutoRoute, InputState } from "./movementState.js";
import { clearWalkingGesture } from "./personSignals.js";
import { walkAlong } from "./routeProgress.js";
import type { SeatOffers } from "./seatOffers.js";
import { MOVEMENT_INPUT_TIMEOUT_MS, travelSpeedMps } from "./travelSpeed.js";
import { VEHICLE_COLLISION_RADIUS_M, worldForVehicle } from "./officeVehicles.js";

const SPATIAL_PROJECTION_INTERVAL_MS = 100;
const DISTANT_MARKER_UPDATE_INTERVAL_MS = 1_000;
const GHOST_HINT_COOLDOWN_MS = 3_500;
/** Somebody who does not get on for this long is held up by something. */
const HELD_UP_TICKS = 12;

type Simulation = {
  players: ReadonlyMap<string, PlayerState>;
  inputs: ReadonlyMap<string, InputState>;
  routes: Map<string, AutoRoute>;
  ghosts: ReadonlyMap<string, boolean>;
  lastHint: Map<string, number>;
  mediaZones: ReadonlyMap<string, RoomLayoutZone>;
  seatOffers: Pick<SeatOffers, "due" | "scan" | "moving">;
  journeys: Pick<Journeys, "tick" | "arrived" | "heldUp">;
  following: Pick<FollowPeople, "tick" | "speedMps" | "stop">;
  nowMs(): number;
  freeTrapped(nowMs: number): void;
  deadlineDue(): boolean;
  world(): WorldConfig;
  zones(): RoomLayoutZone[];
  accessWorld(id: string, world: WorldConfig): WorldConfig;
  canEnter(id: string, zoneId: string): boolean;
  hint(id: string): void;
  vehiclesMoved(): void;
  project(): void;
  count(skip: "emptyRoomTickSkips" | "stationaryTickSkips"): void;
};

/** One set of ports and clocks per office. The loop mutates the authoritative people in place. */
export class OfficeSimulation {
  private nextSpatialProjectionAtMs = 0;
  private nextDistantMarkerUpdateAtMs = 0;
  private spatialProjectionDirty = true;

  constructor(private readonly state: Simulation) {}

  moved() { this.spatialProjectionDirty = true; }

  tick(deltaSeconds: number) {
    const state = this.state;
    if (state.players.size === 0 && !state.deadlineDue()) {
      state.count("emptyRoomTickSkips");
      return;
    }
    const now = state.nowMs();
    state.freeTrapped(now);
    state.journeys.tick();
    state.following.tick(now);
    const world = state.world(), zones = state.zones();
    let vehicleCollisionChanged = false;
    for (const [sessionId, player] of state.players) {
      const input = state.inputs.get(sessionId);
      if (!input) continue;

      // Stop a player if the connection has gone quiet; a held key cannot move
      // an avatar forever after the browser stops sending input.
      let intent: InputState = now - input.receivedAt > MOVEMENT_INPUT_TIMEOUT_MS ? { x: 0, z: 0, receivedAt: now } : input;
      const route = state.routes.get(sessionId);
      const standing = intent.x === 0 && intent.z === 0 && !route && !player.vehicleId;
      if (standing && (player.sittingPropId || player.ridingHorse || !state.seatOffers.due(sessionId, now))
        && player.rotation === resolvePlayerFacing({ input: intent, seated: Boolean(player.sittingPropId), inVehicle: false, currentRotation: player.rotation })) {
        state.count("stationaryTickSkips");
        continue;
      }
      const movementSpeed = route?.followTargetSessionId
        ? state.following.speedMps(route.followTargetSessionId)
        : travelSpeedMps(world.movementSpeed, Boolean(player.vehicleId), player.ridingHorse, route?.speedMps, intent.sprint);
      let movementWorld = player.vehicleId
        ? { ...worldForVehicle(player, world), playerRadius: Math.max(world.playerRadius, VEHICLE_COLLISION_RADIUS_M), movementSpeed }
        : { ...world, movementSpeed };
      if (state.ghosts.get(sessionId) && !route) movementWorld = ghostCollisionWorld(movementWorld);
      if (route) movementWorld = state.accessWorld(sessionId, movementWorld);
      const currentPosition = { x: player.x, z: player.z };
      const step = route && intent.x === 0 && intent.z === 0 ? walkAlong(route, currentPosition, deltaSeconds, movementWorld) : undefined;
      if (step) intent = { ...step.heading, receivedAt: input.receivedAt };
      // The rendered avatar is anchored to its chair while seated, but its authoritative coordinates remain at the
      // walkable place beside it. Clearing the seat lets the avatar begin to move from there.
      if (intent.x !== 0 || intent.z !== 0) player.sittingPropId = "";
      const next = step ? { ...step.position } : movePlayer(currentPosition, intent, deltaSeconds, movementWorld);
      const previousZoneId = state.mediaZones.get(sessionId)?.id ?? null;
      const destinationZone = zoneAtWithExitMargin(next, zones);
      const blockedByLockedZone = Boolean(destinationZone && destinationZone.id !== previousZoneId && !state.canEnter(sessionId, destinationZone.id));
      if (blockedByLockedZone) {
        next.x = player.x;
        next.z = player.z;
      } else if (!route && !state.ghosts.get(sessionId) && !player.vehicleId && (intent.x !== 0 || intent.z !== 0)) {
        const withoutProps = movePlayer(currentPosition, intent, deltaSeconds, ghostCollisionWorld(movementWorld));
        const withoutPropsZone = zoneAtWithExitMargin(withoutProps, zones);
        const wouldEnterLockedZone = Boolean(withoutPropsZone && withoutPropsZone.id !== previousZoneId && !state.canEnter(sessionId, withoutPropsZone.id));
        const lastHintAt = state.lastHint.get(sessionId);
        const cooldownElapsed = lastHintAt === undefined || now - lastHintAt >= GHOST_HINT_COOLDOWN_MS;
        if (!wouldEnterLockedZone && cooldownElapsed && movementBlockedByProps(next, withoutProps)) {
          state.lastHint.set(sessionId, now);
          state.hint(sessionId);
        }
      }
      if (player.x !== next.x || player.z !== next.z) { clearWalkingGesture(player); this.spatialProjectionDirty = true; }
      player.x = next.x;
      player.z = next.z;
      if (standing && !player.sittingPropId && !player.ridingHorse) state.seatOffers.scan(sessionId, player, now);
      else state.seatOffers.moving(sessionId);
      // Keep the player seated when a collision blocks a direction. They can
      // steer away with another WASD direction; ejecting on a single blocked
      // simulation tick made manual driving feel like the keys were ignored.
      player.rotation = resolvePlayerFacing({ input: intent, seated: Boolean(player.sittingPropId), inVehicle: Boolean(player.vehicleId), currentRotation: player.rotation });
      if (player.vehicleId && player.vehiclePropId) {
        if (Math.hypot(player.vehiclePropX - player.x, player.vehiclePropZ - player.z) > 0.001
          || Math.abs(player.vehiclePropRotation - player.rotation) > 0.001) vehicleCollisionChanged = true;
        player.vehiclePropX = player.x;
        player.vehiclePropZ = player.z;
        player.vehiclePropRotation = player.rotation;
      }
      if (route && step) this.endWalkStep(sessionId, route, step.arrived, step.heldUp || blockedByLockedZone);
    }
    if (vehicleCollisionChanged) state.vehiclesMoved();
    if (now >= this.nextDistantMarkerUpdateAtMs) {
      for (const player of state.players.values()) {
        player.markerX = player.x;
        player.markerZ = player.z;
        player.markerRotation = player.rotation;
      }
      this.nextDistantMarkerUpdateAtMs = now + DISTANT_MARKER_UPDATE_INTERVAL_MS;
    }
    if (this.spatialProjectionDirty || now >= this.nextSpatialProjectionAtMs || state.deadlineDue()) {
      this.spatialProjectionDirty = false;
      this.nextSpatialProjectionAtMs = now + SPATIAL_PROJECTION_INTERVAL_MS;
      state.project();
    }
  }

  /** After a tick on a route: the walk may be over, or something may stand in the way. */
  private endWalkStep(sessionId: string, route: AutoRoute, arrived: boolean, heldUp: boolean) {
    route.stalledTicks = heldUp ? route.stalledTicks + 1 : 0;
    if (arrived) this.state.routes.delete(sessionId);
    if (route.followTargetSessionId) { if (route.stalledTicks >= HELD_UP_TICKS) this.state.following.stop(sessionId, "blocked"); }
    else if (arrived) this.state.journeys.arrived(sessionId);
    else if (route.stalledTicks >= HELD_UP_TICKS) this.state.journeys.heldUp(sessionId);
  }
}
