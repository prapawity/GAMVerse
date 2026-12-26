import { teamHouses, tenTeamVillageEntries, type RoomLayout } from "@gammyverse/shared";

/** A place of the office that everybody may walk to, for a list. `at` is where to walk; `id` identifies its zone or team house. */
export type WalkablePlace = { id: string; name: string; kind: "shared" | "meeting" | "team" | "restroom"; at: { x: number; z: number } };

const ORDER: readonly WalkablePlace["kind"][] = ["shared", "meeting", "team", "restroom"];

/**
 * The shared rooms and gardens, the meeting rooms, one entry for each team house and the restrooms, each kind in the order of the map.
 * Desks are left out: one walks to them by the name of the person.
 */
export function walkablePlaces(layout: Pick<RoomLayout, "zones" | "floors" | "props" | "spawnPoint"> & Partial<Pick<RoomLayout, "walls" | "doors" | "dimensions">>): WalkablePlace[] {
  const teamEntries = tenTeamVillageEntries(layout);
  const entries = new Map(teamEntries.map(entry => [entry.meetingId, entry]));
  const tables = new Set(teamHouses(layout).map(({ tableId }) => tableId)), arrival = layout.spawnPoint;
  const places = layout.zones.flatMap(({ id, name, kind, x, z, width, depth }): WalkablePlace[] => {
    if (kind === "private" || !name.trim()) return [];
    const entry = entries.get(id);
    if (entry) return entry.meetingEntry ? [{ id, name, kind: "meeting", at: entry.meetingEntry }] : [];
    // A fountain stands in the middle of the square, and the office refuses a walk into it. Where people arrive the ground is free.
    const arrivesHere = arrival && Math.abs(arrival.x - x) <= width / 2 && Math.abs(arrival.z - z) <= depth / 2;
    return [{ id, name, kind: kind === "place" ? "shared" : kind === "restroom" ? "restroom" : tables.has(id) ? "team" : "meeting", at: arrivesHere ? { x: arrival.x, z: arrival.z } : { x, z } }];
  });
  places.push(...teamEntries.map(entry => ({ id: entry.teamId, name: entry.teamName, kind: "team" as const, at: entry.deskEntry })));
  return places.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
}
