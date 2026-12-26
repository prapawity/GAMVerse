import { CAMPUS_WORLD, zoneAtWithExitMargin, type RoomLayoutProp } from "@gammyverse/shared";
import { hasCameraMovement } from "./camera/cameraInput";
import { heldWalkSpeedMps } from "./camera/heldMovement";
import { OwnWalkBridge } from "./ownWalkBridge";
import { writeProximityDomePoints } from "./proximityDomePoints";
import { ProximityDomeTopologyCache } from "./proximityDomeTopologyCache";
import { createDomeSmoothers, type DomeEntry } from "./proximityGroupShape";
import { driveablePropsOf, vehicleLocations, type NearbyVehicle } from "./vehicles/vehicleLocations";
import type { PlayerSnapshot, WorldProps } from "./worldProps";

const NO_KEYS: ReadonlySet<string> = new Set();
const NO_PROPS: readonly RoomLayoutProp[] = [];

/** The two renderers consume the same walk, voice zones and server-reported vehicle positions. */
export function createOfficeFrame(changeHint: (driving: boolean, near: NearbyVehicle | null) => void) {
  const bridge = new OwnWalkBridge(),
    topology = new ProximityDomeTopologyCache(),
    smooth = createDomeSmoothers();
  const points = new Map<string, PlayerSnapshot>();
  let known: readonly RoomLayoutProp[] | null = null;
  let vehicles: ReturnType<typeof driveablePropsOf> = [];
  let driving = false,
    nearby: NearbyVehicle | null = null;
  return (props: WorldProps, nowMs: number) => {
    const layout = props.roomLayout,
      localId = props.localSessionIdRef.current;
    const keys = props.heldKeysRef?.current ?? NO_KEYS,
      walking = hasCameraMovement(keys);
    const players = bridge.frame(
      props.playersRef.current,
      localId,
      keys,
      walking,
      layout,
      nowMs,
      heldWalkSpeedMps(keys, props.firstPersonViewRef.current && !props.map2dViewRef?.current),
    );
    const localPlayer = localId ? players.get(localId) : undefined;
    const radius = CAMPUS_WORLD.proximityRadius;
    let sharedDomes: DomeEntry[] = [];
    if (!props.mapEditMode && localId && localPlayer) {
      const zones = layout?.zones ?? [];
      writeProximityDomePoints(points, players, (player) => Boolean(zoneAtWithExitMargin(player, zones)));
      sharedDomes = smooth(topology.update(localId, points, radius, Boolean(props.proximityGroupIdRef?.current) && points.has(localId)), nowMs);
    } else {
      points.clear();
      smooth(topology.update(null, points, radius, false), nowMs);
    }
    const placed = layout?.props ?? NO_PROPS;
    if (known !== placed) {
      known = placed;
      vehicles = driveablePropsOf(placed);
    }
    const { nearest, occupantsByProp, parkedByProp } = vehicleLocations(vehicles, players.values(), localPlayer);
    if (driving !== !!localPlayer?.vehicleId || nearby?.propId !== nearest?.propId || nearby?.vehicleId !== nearest?.vehicleId) {
      driving = !!localPlayer?.vehicleId;
      nearby = nearest;
      changeHint(driving, nearby);
    }
    return { players, localId, localPlayer, walking, sharedDomes, driveableProps: vehicles, occupantsByProp, parkedByProp };
  };
}
export type ReadOfficeFrame = ReturnType<typeof createOfficeFrame>;
