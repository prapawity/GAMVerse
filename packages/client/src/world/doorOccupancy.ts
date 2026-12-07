import type { RoomLayoutZone } from "@gammyverse/shared";

type Point = { x: number; z: number };

/** The room a generated door leads into (door ids are `${zone.id}-entrance-…`). */
export function doorRoom(doorId: string, zones: readonly RoomLayoutZone[]) {
  return zones.find((zone) => doorId.startsWith(`${zone.id}-entrance-`));
}

/** True when anyone stands inside the room (zones are stored by their centre). */
export function roomOccupied(zone: RoomLayoutZone | undefined, people: Iterable<Point>) {
  if (!zone) return true; // A door with no known room keeps the old walk-up behaviour.
  for (const person of people) if (Math.abs(person.x - zone.x) <= zone.width / 2 && Math.abs(person.z - zone.z) <= zone.depth / 2) return true;
  return false;
}

/**
 * Doors of empty rooms stand open; a room with someone inside closes its door for privacy. Closed is never locked:
 * the door still swings open while anyone walks up to it, and for a moment after.
 */
export function doorShouldOpen(someoneNearby: boolean, holdingOpen: boolean, occupied: boolean) {
  return someoneNearby || holdingOpen || !occupied;
}
