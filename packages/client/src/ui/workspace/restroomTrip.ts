import type { RoomLayoutZone } from "@gammyverse/shared";
import { isInsideZone } from "../../world/zoneVisibility";

type Place = { x: number; z: number };
type Zones = readonly RoomLayoutZone[];

export function nearestRestroom(zones: Zones, position: Place | undefined): RoomLayoutZone | null {
  const distanceM = (zone: Place) => Math.hypot(zone.x - (position?.x ?? 0), zone.z - (position?.z ?? 0));
  return zones.filter(zone => zone.kind === "restroom").sort((a, b) => distanceM(a) - distanceM(b))[0] ?? null;
}

/**
 * Where "Back to Available" takes somebody whose status was Toilet: back to where they came from, but only out of the
 * restroom or off the way there. Whoever has walked somewhere else meanwhile, perhaps into a meeting, stays there.
 */
export function restroomReturn(from: Place | null, position: Place | undefined, travel: { status: string; destination: Place | null } | null, zones: Zones): Place | null {
  const inRestroom = (place: Place) => zones.some(zone => zone.kind === "restroom" && isInsideZone(place, zone));
  const onTheWay = travel?.status === "started" && travel.destination !== null && inRestroom(travel.destination);
  return from && (onTheWay || (position && inRestroom(position))) ? from : null;
}
