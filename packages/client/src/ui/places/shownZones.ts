import type { RoomLayoutZone } from "@gammyverse/shared";
import type { WalkablePlace } from "./walkablePlaces";

/**
 * The zones as people read them. The table of a team is stored with the name of the team, so in a list it looked like the whole house;
 * here it is called what it is. Only the shown name changes, nothing is saved, so offices that exist already are right too.
 */
export function shownZones(zones: readonly RoomLayoutZone[], places: readonly WalkablePlace[], tableOf: (team: string) => string): readonly RoomLayoutZone[] {
  const tables = new Set(places.flatMap(({ id, kind }) => kind === "team" ? [id] : []));
  return tables.size === 0 ? zones : zones.map((zone) => tables.has(zone.id) ? { ...zone, name: tableOf(zone.name) } : zone);
}

/** A booking keeps the name that its room had in the database; it is read with the name that the lists show. */
export const withShownName = <T extends { readonly zoneId: string; readonly zoneName: string }>(entry: T, zones: readonly Pick<RoomLayoutZone, "id" | "name">[]): T => {
  const name = zones.find(({ id }) => id === entry.zoneId)?.name;
  return name === undefined || name === entry.zoneName ? entry : { ...entry, zoneName: name };
};
