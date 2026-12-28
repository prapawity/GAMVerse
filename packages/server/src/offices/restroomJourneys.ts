import type { Position, RoomLayoutZone } from "@gammyverse/shared";

/** Restroom destinations come from server geometry and the caller's current access. */
export function accessibleRestrooms(zones: readonly RoomLayoutZone[], mayEnter: (zoneId: string) => boolean) {
  return zones.filter(zone => zone.kind === "restroom" && mayEnter(zone.id));
}

export function insideRestroom(at: Position, zones: readonly RoomLayoutZone[]): boolean {
  return zones.some(zone => Math.abs(at.x - zone.x) < zone.width / 2 && Math.abs(at.z - zone.z) < zone.depth / 2);
}
