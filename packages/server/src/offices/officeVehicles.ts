import { KENNEY_VEHICLE_IDS, VEHICLE_INTERACTION_REACH_M, roomPropCollisionFootprint, type PlayerState, type RoomLayoutProp, type WorldConfig } from "@gammyverse/shared";
import { standForMovement } from "./personSignals.js";
import { propDefinitionByAsset } from "./roomSeatIndex.js";
import { vehicleExitPosition } from "./vehicleExitPosition.js";

export const VEHICLE_COLLISION_RADIUS_M = 0.48;

type VehicleState = {
  players: ReadonlyMap<string, PlayerState>;
  props(): readonly RoomLayoutProp[];
  invalidateDesk(id: string): void;
  cancelTravel(id: string): void;
  clearRoute(id: string): void;
  refreshCollision(): void;
  exitWorld(id: string, player: PlayerState): WorldConfig;
  moved(): void;
  activity(id: string, action: "vehicle.enter" | "vehicle.leave", vehicle: string): void;
  exited(id: string): void;
};

/** The parked prop remains on the map but must never block its driver. */
export function worldForVehicle(player: PlayerState, world: WorldConfig): WorldConfig {
  return player.vehicleId && player.vehiclePropId ? { ...world, excludedVehiclePropId: player.vehiclePropId } : world;
}

export class OfficeVehicles {
  constructor(private readonly state: VehicleState) {}

  dismount(id: string, payload: unknown) {
    this.state.invalidateDesk(id);
    const player = this.state.players.get(id);
    if (!player || payload !== "") return;
    this.state.cancelTravel(id);
    this.exit(id, player);
    this.state.clearRoute(id);
  }

  interact(id: string, payload: unknown, reply: (status: { status: string; vehicleId?: string }) => void) {
    const state = this.state;
    state.invalidateDesk(id);
    const player = state.players.get(id);
    if (!player) return;
    state.cancelTravel(id);
    if (player.vehicleId) {
      state.clearRoute(id);
      this.exit(id, player);
      return;
    }
    if (typeof payload !== "object" || payload === null || !("propId" in payload) || typeof payload.propId !== "string") return;
    const placed = state.props().find(item => item.id === payload.propId);
    const vehicleId = placed && propDefinitionByAsset.get(placed.asset)?.vehicleId;
    if (!placed || !vehicleId || !KENNEY_VEHICLE_IDS.includes(vehicleId as (typeof KENNEY_VEHICLE_IDS)[number])) return;
    const occupied = [...state.players].some(([otherId, other]) => otherId !== id && Boolean(other.vehicleId) && other.vehiclePropId === placed.id);
    const parked = [...state.players.values()].find(other => other.vehiclePropId === placed.id && !other.vehicleId);
    const position = parked ? { x: parked.vehiclePropX, z: parked.vehiclePropZ } : placed;
    if (occupied || Math.hypot(player.x - position.x, player.z - position.z) > VEHICLE_INTERACTION_REACH_M) {
      reply({ status: occupied ? "occupied" : "too-far" });
      return;
    }
    // A parked mount's last rider supplied its pose. Retire that reference before
    // the new rider moves, so renderers and collision see just one live pose.
    if (parked && parked !== player) parked.vehiclePropId = "";
    player.vehiclePropId = placed.id;
    player.vehiclePropX = position.x;
    player.vehiclePropZ = position.z;
    player.vehiclePropRotation = parked?.vehiclePropRotation ?? placed.rotation;
    player.rollingChair = false;
    player.ridingHorse = false;
    player.vehicleId = vehicleId;
    player.vehicleMode = "manual";
    state.refreshCollision();
    standForMovement(player);
    player.rotation = player.vehiclePropRotation;
    state.clearRoute(id);
    state.activity(id, "vehicle.enter", vehicleId);
    reply({ status: "entered", vehicleId });
  }

  exit(id: string, player: PlayerState) {
    if (!player.vehicleId) return false;
    const prop = player.vehiclePropId ? this.state.props().find(item => item.id === player.vehiclePropId) : undefined;
    const footprint = prop ? roomPropCollisionFootprint({ ...prop, rotation: player.rotation }) : undefined;
    const world = this.state.exitWorld(id, player);
    const occupied = [...this.state.players].filter(([other]) => other !== id).map(([, other]) => ({ x: other.x, z: other.z }));
    const exit = vehicleExitPosition(player, footprint, world, occupied);
    if (!exit) return false;
    const exitedVehicleId = player.vehicleId;
    this.state.moved();
    if (player.vehiclePropId) {
      player.vehiclePropX = player.x;
      player.vehiclePropZ = player.z;
      player.vehiclePropRotation = player.rotation;
    }
    player.x = exit.x;
    player.z = exit.z;
    player.sittingPropId = "";
    player.vehicleId = "";
    player.vehicleMode = "";
    if (player.vehiclePropId) this.state.refreshCollision();
    this.state.activity(id, "vehicle.leave", exitedVehicleId);
    this.state.exited(id);
    return true;
  }
}
