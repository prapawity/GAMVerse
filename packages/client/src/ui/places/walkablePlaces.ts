import { teamHouses, type RoomLayout } from "@gammyverse/shared";

/** A place of the office that everybody may walk to, for a list. `at` is where to walk; `id` is the id of its zone. */
export type WalkablePlace = { id: string; name: string; kind: "shared" | "meeting" | "team" | "restroom"; at: { x: number; z: number } };

const ORDER: readonly WalkablePlace["kind"][] = ["shared", "meeting", "team", "restroom"];

/**
 * The shared rooms and gardens, the meeting rooms, one entry for each team house and the restrooms, each kind in the order of the map.
 * Desks are left out: one walks to them by the name of the person.
 */
export function walkablePlaces(layout: Pick<RoomLayout, "zones" | "floors" | "props" | "spawnPoint">): WalkablePlace[] {
  const tables = new Set(teamHouses(layout).map(({ tableId }) => tableId)), arrival = layout.spawnPoint;
  const places = layout.zones.flatMap(({ id, name, kind, x, z, width, depth }): WalkablePlace[] => {
    if (kind === "private" || !name.trim()) return [];
    // A fountain stands in the middle of the square, and the office refuses a walk into it. Where people arrive the ground is free.
    const arrivesHere = arrival && Math.abs(arrival.x - x) <= width / 2 && Math.abs(arrival.z - z) <= depth / 2;
    return [{ id, name, kind: kind === "place" ? "shared" : kind === "restroom" ? "restroom" : tables.has(id) ? "team" : "meeting", at: arrivesHere ? { x: arrival.x, z: arrival.z } : { x, z } }];
  });
  return places.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
}
