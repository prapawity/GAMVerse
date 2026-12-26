import {
  KENNEY_VEHICLE_IDS,
  roomPropCollisionFootprint,
  roomPropDefinition,
  type KenneyVehicleId,
  type RoomLayoutProp,
} from "@gammyverse/shared";

const INTERACTION_RADIUS_M = 3.2;
type Driver = { x: number; z: number; vehicleId?: string; vehiclePropId?: string; vehiclePropX?: number; vehiclePropZ?: number };
export type NearbyVehicle = { vehicleId: KenneyVehicleId; propId: string };

/** Resolve the catalog and unrotated layout once per revision, outside the frame loop. */
export function driveablePropsOf(props: readonly RoomLayoutProp[]) {
  return props.flatMap((placed) => {
    const id = roomPropDefinition(placed.asset)?.vehicleId as KenneyVehicleId | undefined;
    return id && KENNEY_VEHICLE_IDS.includes(id) ? [{ ...placed, vehicleId: id, initialFootprint: roomPropCollisionFootprint(placed) }] : [];
  });
}

export function vehicleLocations<T extends Driver>(
  vehicles: readonly { id: string; vehicleId: KenneyVehicleId; x: number; z: number }[],
  drivers: Iterable<T>,
  local: Driver | undefined,
) {
  const occupantsByProp = new Map<string, T>(),
    parkedByProp = new Map<string, T>();
  for (const driver of drivers) {
    if (!driver.vehiclePropId) continue;
    const index = driver.vehicleId ? occupantsByProp : parkedByProp;
    if (!index.has(driver.vehiclePropId)) index.set(driver.vehiclePropId, driver);
  }
  let nearest: NearbyVehicle | null = null,
    distanceM = INTERACTION_RADIUS_M;
  if (local && !local.vehicleId)
    for (const prop of vehicles) {
      if (occupantsByProp.has(prop.id)) continue;
      // When a driver steps out, the vehicle stays at its last server position.
      const parked = parkedByProp.get(prop.id);
      const distance = Math.hypot(local.x - (parked?.vehiclePropX ?? prop.x), local.z - (parked?.vehiclePropZ ?? prop.z));
      if (distance >= distanceM) continue;
      distanceM = distance;
      nearest = { vehicleId: prop.vehicleId, propId: prop.id };
    }
  return { nearest, occupantsByProp, parkedByProp };
}
