import {
  APP_VERSION, campusWorldFromConfig, readRoomLayout, roomPropDefinition, roomPropSeatAnchors, roomPropSeatReference,
  roomPropCollisionFootprint, roomPropCollisionClearanceRadius, isRoomPropBed, KENNEY_VEHICLE_IDS,
  type OfficeLayoutKind,
} from "./index.js";
import { voiceAreas } from "./indoorRooms.js";
import { finishGround } from "./finishedGround.js";
import { hasVoiceRoom } from "./zoneMembership.js";
import { SEAT_OFFER_REACH_M, VEHICLE_INTERACTION_REACH_M } from "./interactionReach.js";

export const FINISHED_OFFICE_MAP_VERSION = 2;
export type FinishedMapVersions = { configVersion: number; propsVersion: number; desksVersion: number; layoutKind: OfficeLayoutKind };

/** The catalogue, wall openings and terrain are resolved here before crossing the service boundary. */
export function finishOfficeMap(officeId: string, config: unknown, versions: FinishedMapVersions) {
  const layout = readRoomLayout(config);
  const vehicles = layout.props.flatMap(prop => {
    const vehicleId = roomPropDefinition(prop.asset)?.vehicleId;
    if (!vehicleId) return [];
    return [{
      id: prop.id, vehicleId, x: prop.x, z: prop.z, rotation: prop.rotation,
      ...roomPropCollisionFootprint({ ...prop, rotation: 0 }),
      clearanceM: roomPropCollisionClearanceRadius(prop), collision: Boolean(prop.collision && !prop.elevation),
      drivable: KENNEY_VEHICLE_IDS.some(id => id === vehicleId),
    }];
  });
  const world = campusWorldFromConfig(config, new Set(vehicles.map(vehicle => vehicle.id)));
  return {
    version: FINISHED_OFFICE_MAP_VERSION, officeId, ...versions, appVersion: APP_VERSION,
    dimensions: { width: world.width, depth: world.depth },
    playerRadius: world.playerRadius, movementSpeed: world.movementSpeed,
    proximityRadius: world.proximityRadius, voiceFullVolumeRadius: world.voiceFullVolumeRadius,
    blockers: [...world.walls, ...world.obstacles], ghostBlockers: world.walls,
    vehicleInteractionReachM: VEHICLE_INTERACTION_REACH_M,
    seatOfferReachM: SEAT_OFFER_REACH_M,
    vehicles,
    indoorVoiceAreas: voiceAreas(layout).map(({ id, left, right, top, bottom }) => ({ id, left, right, top, bottom })),
    zones: layout.zones.filter(hasVoiceRoom).map(({ id, kind, name, x, z, width, depth, ownerUsername }) =>
      ({ id, kind, name, x, z, width, depth, ...(ownerUsername ? { ownerUsername } : {}) })),
    seats: layout.props.flatMap(prop => {
      const definition = roomPropDefinition(prop.asset);
      if (definition?.interaction !== "sit") return [];
      const footprint = roomPropCollisionFootprint({ ...prop, rotation: 0 });
      return roomPropSeatAnchors(prop, definition).map(anchor => ({
        id: roomPropSeatReference(prop.id, anchor.index), propId: prop.id,
        x: anchor.x, z: anchor.z, rotation: prop.rotation, facing: anchor.facingRad,
        propX: prop.x, propZ: prop.z, width: prop.width, depth: prop.depth,
        localX: anchor.localX, localZ: anchor.localZ, bed: isRoomPropBed(prop.asset),
        collisionWidth: footprint.width,
        collisionDepth: footprint.depth,
        clearanceM: roomPropCollisionClearanceRadius(prop),
      }));
    }),
    spawnPoints: world.spawnPoints,
    ground: finishGround(layout),
    recoveryZones: layout.zones.map(({ id, kind, x, z, width, depth }) => ({ id, kind, x, z, width, depth })),
    map: { config, configVersion: versions.configVersion,
      desksVersion: versions.configVersion + versions.desksVersion, revision: 0 },
  };
}
export type FinishedOfficeMap = ReturnType<typeof finishOfficeMap>;
