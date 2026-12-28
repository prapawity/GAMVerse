import { CAMPUS_WORLD, type RoomLayoutProp } from "@gammyverse/shared";
import { hasCameraMovement } from "./camera/cameraInput";
import { PersonSignalFrames } from "./people/personSignals";
import { isInDomeRoom, proximityDomeRooms } from "./proximityDomeRooms";
import { writeProximityDomePoints } from "./proximityDomePoints";
import { ProximityDomeTopologyCache } from "./proximityDomeTopologyCache";
import { createDomeSmoothers, type DomeEntry } from "./proximityGroupShape";
import { driveablePropsOf, vehicleLocations, type NearbyVehicle } from "./vehicles/vehicleLocations";
import type { PlayerSnapshot, WorldProps } from "./worldProps";

const NO_KEYS: ReadonlySet<string> = new Set();
const NO_PROPS: readonly RoomLayoutProp[] = [];

/** The two renderers consume the same walk, voice zones and server-reported vehicle positions. */
export function createOfficeFrame(changeHint: (driving: boolean, near: NearbyVehicle | null) => void) {
  const signals = new PersonSignalFrames<PlayerSnapshot>(),
    topology = new ProximityDomeTopologyCache(),
    smooth = createDomeSmoothers();
  const points = new Map<string, PlayerSnapshot>();
  let known: readonly RoomLayoutProp[] | null = null;
  let vehicles: ReturnType<typeof driveablePropsOf> = [];
  let driving = false,
    nearby: NearbyVehicle | null = null;
  return (props: WorldProps, nowMs: number, reduceMotion = false) => {
    const layout = props.roomLayout,
      localId = props.localSessionIdRef.current;
    const keys = props.heldKeysRef?.current ?? NO_KEYS,
      walking = hasCameraMovement(keys);
    const presented = props.manualMovementRef?.current.frame(props.playersRef.current, localId, layout, nowMs) ?? props.playersRef.current;
    const players = signals.frame(presented, nowMs, reduceMotion);
    const authoritativeLocal = localId ? props.playersRef.current.get(localId) : undefined;
    const localPlayer = localId ? players.get(localId) : undefined;
    const radius = CAMPUS_WORLD.proximityRadius;
    let sharedDomes: DomeEntry[] = [];
    if (!props.mapEditMode && localId && localPlayer) {
      const rooms = proximityDomeRooms(layout);
      writeProximityDomePoints(points, players, (player, id) => isInDomeRoom(player, rooms) || isInDomeRoom(props.playersRef.current.get(id) ?? player, rooms));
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
    const { nearest, occupantsByProp, parkedByProp } = vehicleLocations(vehicles, props.playersRef.current.values(), authoritativeLocal);
    if (driving !== !!localPlayer?.vehicleId || nearby?.propId !== nearest?.propId || nearby?.vehicleId !== nearest?.vehicleId) {
      driving = !!localPlayer?.vehicleId;
      nearby = nearest;
      changeHint(driving, nearby);
    }
    return { players, localId, localPlayer, authoritativeLocal, walking, sharedDomes, driveableProps: vehicles, occupantsByProp, parkedByProp };
  };
}
export type ReadOfficeFrame = ReturnType<typeof createOfficeFrame>;
