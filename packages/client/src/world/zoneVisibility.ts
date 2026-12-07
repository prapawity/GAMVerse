import { USER_STATUS_PRESENTATIONS } from "../presencePresentation";
import { campusRoomStyle, type RoomLayoutZone, type RoomLayoutWall } from "@gammyverse/shared";

export type ZonePosition = { x: number; z: number };
export type ZoneOccupant = ZonePosition & { displayName: string; username: string; status?: string };

export function isInsideZone(position: ZonePosition, zone: RoomLayoutZone): boolean {
  return Math.abs(position.x - zone.x) <= zone.width / 2 && Math.abs(position.z - zone.z) <= zone.depth / 2;
}

/** 3D: every room you are not standing in has a roof that hides its props and people.
 * The 2D map has no roofs (it shows every interior) and passes `MAP2D_ZONE_ROOFS_ENABLED`. */
export const ZONE_ROOFS_ENABLED = true;
export const MAP2D_ZONE_ROOFS_ENABLED = false;

export function coveredZones(zones: readonly RoomLayoutZone[], local: ZonePosition | undefined, editing = false, roofsEnabled = ZONE_ROOFS_ENABLED): RoomLayoutZone[] {
  if (!roofsEnabled || editing) return [];
  return zones.filter(zone => !local || !isInsideZone(local, zone));
}

/** Locked rooms you are not in are shown through frosted glass: their props and people blur, names hide. */
export function frostedZones(zones: readonly RoomLayoutZone[], local: ZonePosition | undefined, lockedZoneIds: readonly string[], editing = false): RoomLayoutZone[] {
  if (editing || lockedZoneIds.length === 0) return [];
  return zones.filter(zone => lockedZoneIds.includes(zone.id) && !(local && isInsideZone(local, zone)));
}

export function isCoveredPosition(position: ZonePosition, zones: readonly RoomLayoutZone[]): boolean {
  return zones.some(zone => isInsideZone(position, zone));
}

export function zoneOccupantRows(zone: RoomLayoutZone, players: Iterable<ZoneOccupant>): { name: string; color: string; statusLabel: string }[] {
  return [...players].filter(player => isInsideZone(player, zone)).map(player => {
    const presentation = Object.entries(USER_STATUS_PRESENTATIONS).find(([status]) => status === player.status)?.[1] ?? USER_STATUS_PRESENTATIONS.available;
    return { name: player.displayName.trim() || player.username, color: presentation.color, statusLabel: presentation.label };
  });
}

export const DEFAULT_ZONE_ROOF_HEIGHT_M = 2.5;
export function zoneRoofHeightM(zone: RoomLayoutZone, walls: readonly RoomLayoutWall[]): number {
  const heights = walls.filter(wall => isInsideZone(wall, zone)).map(wall => wall.height);
  return heights.length ? Math.max(...heights) : DEFAULT_ZONE_ROOF_HEIGHT_M;
}

export function zoneRoofColor(zone: RoomLayoutZone, walls: readonly RoomLayoutWall[]): string {
  return campusRoomStyle(zone)?.roofColor ?? walls.find(wall => isInsideZone(wall, zone))?.color ?? "#63bbd0";
}
