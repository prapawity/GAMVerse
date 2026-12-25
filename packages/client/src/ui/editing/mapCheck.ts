import { CAMPUS_WORLD, newlyBlockedEntrances, spawnProblem, type RoomLayout } from "@gammyverse/shared";
import { roomName } from "./mapMerge";

export const MAP_CHECK_WORDS = {
  entrance: (room: string) => `Nobody can get into ${room}: its door is blocked. Move the door to another side, or clear the way to it.`,
  outside: (room: string) => `${room} stands outside the map. Move it in.`,
  wallOutside: "A wall stands outside the map. Move or remove its room.",
} as const;

/** What would make the server refuse this map, in words, before anything is sent. The server checks it again. */
export function mapFault(base: RoomLayout, draft: RoomLayout): string | null {
  const { width, depth } = draft.dimensions ?? CAMPUS_WORLD;
  const sticksOut = (x: number, z: number, w: number, d: number) => Math.abs(x) + w / 2 > width / 2 || Math.abs(z) + d / 2 > depth / 2;
  const outside = draft.zones.find((zone) => sticksOut(zone.x, zone.z, zone.width, zone.depth));
  if (outside) return MAP_CHECK_WORDS.outside(roomName(outside));
  if (draft.walls.some((wall) => sticksOut(wall.x, wall.z, wall.axis === "horizontal" ? wall.length : wall.thickness, wall.axis === "vertical" ? wall.length : wall.thickness))) return MAP_CHECK_WORDS.wallOutside;
  // Whatever blocks it: the room itself, a wall, a pond or a hill. What was blocked before stops no save.
  const [blocked] = newlyBlockedEntrances(draft, base);
  if (blocked) return MAP_CHECK_WORDS.entrance(roomName(draft.zones.find((zone) => zone.id === blocked.zoneId)!));
  return spawnProblem({ ...draft, props: [] }); // Furniture is saved by itself and does not count here.
}
