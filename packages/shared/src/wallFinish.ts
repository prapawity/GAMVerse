import type { RoomLayoutZone } from "./roomLayout.js";

/** Surface look of a plain geometry wall. Asset-model walls ignore it. */
export const ROOM_WALL_FINISHES = ["plaster", "wainscot", "stripes", "dots", "leaves", "brick", "wood", "stone", "tile", "concrete", "siding", "glass", "hull", "panel"] as const;
export type RoomWallFinish = (typeof ROOM_WALL_FINISHES)[number];

export const isRoomWallFinish = (value: unknown): value is RoomWallFinish =>
  typeof value === "string" && (ROOM_WALL_FINISHES as readonly string[]).includes(value);

/**
 * Finish for a wall that has none stored, picked from the room it encloses (spaceship theme,
 * PROJECT_DOCS.md, Spaceship theme): soft cabin panels in studios, meeting rooms and the lounge, bare hull
 * bulkheads in the big shared halls and outside rooms, tiles in restrooms.
 */
export function defaultWallFinish(zone: Pick<RoomLayoutZone, "id" | "kind"> | undefined): RoomWallFinish {
  if (!zone) return "hull";
  if (zone.kind === "restroom" || zone.id.startsWith("shared-restroom-")) return "tile";
  if (zone.id === "shared-lobby" || zone.id === "shared-townhall" || zone.id === "shared-cafeteria") return "hull";
  return "panel";
}

/** Stored finish, else the default for the room whose generated walls carry its id prefix. */
export function wallFinishFor(wall: { id: string; finish?: RoomWallFinish }, zones: readonly Pick<RoomLayoutZone, "id" | "kind">[]): RoomWallFinish {
  if (wall.finish) return wall.finish;
  return defaultWallFinish(zones.find((zone) => wall.id.startsWith(`${zone.id}-wall-`) || wall.id.startsWith(`${zone.id}-`)));
}
