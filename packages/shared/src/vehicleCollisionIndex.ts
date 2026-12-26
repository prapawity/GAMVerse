import {
  CAMPUS_WORLD,
  campusWorldFromConfig,
  makeBlockerGrid,
  roomPropCollisionClearanceRadius,
  roomPropCollisionFootprint,
  type RoomLayout,
  type WorldConfig,
  ROOM_PROP_CATALOG,
} from "./index.js";
const propDefinitionByAsset = new Map<string, (typeof ROOM_PROP_CATALOG)[number]>();
function vehicleDefinition(asset: string) {
  if (propDefinitionByAsset.size === 0) {
    for (const definition of ROOM_PROP_CATALOG) {
      if (!propDefinitionByAsset.has(definition.asset)) propDefinitionByAsset.set(definition.asset, definition);
    }
  }
  return propDefinitionByAsset.get(asset);
}

export type VehiclePose = { x: number; z: number; rotation: number };
type VehicleBlocker = Parameters<typeof makeBlockerGrid>[0][number];

/**
 * Caches map collision until `mapRevision` changes (the caller raises it for every
 * change that blocks or frees a way) and keeps movable/parked
 * vehicle collision in a separate spatial grid. Dynamic refreshes inspect only
 * catalogued vehicle props; they never normalize or rebuild the full map.
 */
export class VehicleCollisionIndex {
  constructor(private readonly observe: { onMapRebuild?(): void; onDynamicUpdate?(): void } = {}) {}
  private mapRevision = -1;
  private staticWorld: WorldConfig = CAMPUS_WORLD;
  private vehicleProps: RoomLayout["props"] = [];
  private poses = new Map<string, VehiclePose>();
  private world: WorldConfig = CAMPUS_WORLD;

  vehicleIdForProp(propId: string): string | undefined {
    const prop = this.vehicleProps.find((item) => item.id === propId);
    return prop && vehicleDefinition(prop.asset)?.vehicleId;
  }

  update(config: unknown, layout: RoomLayout, mapRevision: number, poseOverrides: ReadonlyMap<string, VehiclePose>): WorldConfig {
    if (this.mapRevision !== mapRevision) this.replaceMap(config, layout, mapRevision);
    if (this.updateDynamicVehicles(poseOverrides)) {
      this.world = {
        ...this.staticWorld,
        dynamicCollisionGrid: makeBlockerGrid(this.vehicleBlockers()),
      };
      this.observe.onDynamicUpdate?.();
    }
    return this.world;
  }

  private replaceMap(config: unknown, layout: RoomLayout, mapRevision: number) {
    this.mapRevision = mapRevision;
    this.vehicleProps = layout.props.filter((prop) => Boolean(vehicleDefinition(prop.asset)?.vehicleId));
    const vehicleIds = new Set(this.vehicleProps.map((prop) => prop.id));
    // This is the sole full-world build for a map revision. Vehicle props are
    // omitted from the static layer and represented by the dynamic index.
    this.observe.onMapRebuild?.();
    this.staticWorld = campusWorldFromConfig(config, vehicleIds);
    this.poses.clear();
    this.world = this.staticWorld;
  }

  private updateDynamicVehicles(overrides: ReadonlyMap<string, VehiclePose>) {
    let changed = false;
    const next = new Map<string, VehiclePose>();
    for (const prop of this.vehicleProps) {
      if (!prop.collision || prop.elevation) continue;
      const pose = overrides.get(prop.id) ?? { x: prop.x, z: prop.z, rotation: prop.rotation };
      next.set(prop.id, pose);
      const previous = this.poses.get(prop.id);
      if (!previous || previous.x !== pose.x || previous.z !== pose.z || previous.rotation !== pose.rotation) changed = true;
    }
    if (next.size !== this.poses.size) changed = true;
    if (!changed) return false;
    this.poses = next;
    return true;
  }

  private vehicleBlockers(): VehicleBlocker[] {
    const blockers: VehicleBlocker[] = [];
    for (const prop of this.vehicleProps) {
      const pose = this.poses.get(prop.id);
      if (!pose || !prop.collision || prop.elevation) continue;
      const footprint = roomPropCollisionFootprint({ ...prop, ...pose });
      const playerClearanceRadius = roomPropCollisionClearanceRadius(prop);
      blockers.push({
        x: pose.x,
        z: pose.z,
        width: footprint.width,
        depth: footprint.depth,
        ...(playerClearanceRadius !== CAMPUS_WORLD.playerRadius ? { playerClearanceRadius } : {}),
        vehiclePropId: prop.id,
      });
    }
    return blockers;
  }
}

export interface VehiclePoseSource {
  vehiclePropId: string;
  vehiclePropX: number;
  vehiclePropZ: number;
  vehiclePropRotation: number;
}

/** Parked vehicles retain their last holder's pose even when vehicleId is empty. */
export function vehiclePoseOverrides(players: Iterable<VehiclePoseSource>): Map<string, VehiclePose> {
  const poses = new Map<string, VehiclePose>();
  for (const player of players) {
    if (!player.vehiclePropId) continue;
    poses.set(player.vehiclePropId, { x: player.vehiclePropX, z: player.vehiclePropZ, rotation: player.vehiclePropRotation });
  }
  return poses;
}
