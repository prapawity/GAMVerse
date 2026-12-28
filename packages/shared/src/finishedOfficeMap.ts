import {
  APP_VERSION, campusWorldFromConfig, readRoomLayout, roomPropDefinition, roomPropSeatAnchors, roomPropSeatReference,
  type OfficeLayoutKind,
} from "./index.js";
import { finishGround } from "./finishedGround.js";
import { hasVoiceRoom } from "./zoneMembership.js";

export const FINISHED_OFFICE_MAP_VERSION = 1;
export type FinishedMapVersions = { configVersion: number; propsVersion: number; desksVersion: number; layoutKind: OfficeLayoutKind };

/** The catalogue, wall openings and terrain are resolved here before crossing the service boundary. */
export function finishOfficeMap(officeId: string, config: unknown, versions: FinishedMapVersions) {
  const layout = readRoomLayout(config);
  const world = campusWorldFromConfig(config);
  return {
    version: FINISHED_OFFICE_MAP_VERSION, officeId, ...versions, appVersion: APP_VERSION,
    dimensions: { width: world.width, depth: world.depth },
    playerRadius: world.playerRadius, movementSpeed: world.movementSpeed,
    proximityRadius: world.proximityRadius, voiceFullVolumeRadius: world.voiceFullVolumeRadius,
    blockers: [...world.walls, ...world.obstacles], ghostBlockers: world.walls,
    zones: layout.zones.filter(hasVoiceRoom).map(({ id, kind, name, x, z, width, depth }) => ({ id, kind, name, x, z, width, depth })),
    seats: layout.props.flatMap(prop => {
      const definition = roomPropDefinition(prop.asset);
      return definition?.interaction === "sit" ? roomPropSeatAnchors(prop, definition).map(anchor => ({
        id: roomPropSeatReference(prop.id, anchor.index), x: anchor.x, z: anchor.z, rotation: anchor.facingRad,
      })) : [];
    }),
    spawnPoints: world.spawnPoints,
    ground: finishGround(layout),
    recoveryZones: layout.zones.map(({ id, kind, x, z, width, depth }) => ({ id, kind, x, z, width, depth })),
    map: { config, configVersion: versions.configVersion,
      desksVersion: versions.configVersion + versions.desksVersion, revision: 0 },
  };
}
export type FinishedOfficeMap = ReturnType<typeof finishOfficeMap>;
