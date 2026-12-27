import { teamHouses, type OfficeDesk, type RoomLayout } from "@gammyverse/shared";
import type { FreeDesk, Listed, Place } from "../frame/frameState";
import { foundParts } from "../kit/found";
import type { Say } from "../words/words";
import type { OfficeDesksState } from "../workspace/officeDesks";

type Layout = Pick<RoomLayout, "zones" | "floors" | "props">;

/** The 2D map numbers every desk in a house, before any occupied desks are
 * removed. A campus or custom office has the private zone's own sign instead. */
export function freeDesks(layout: Layout, places: readonly Place[], desks: readonly OfficeDesk[], say: Say): FreeDesk[] {
  const byZone = new Map(desks.filter(desk => desk.ownerUsername === null).map(desk => [desk.zoneId, desk]));
  const teams = new Map(places.filter(place => place.kind === "team").map(place => [place.id, place.name]));
  const list: FreeDesk[] = [];
  function add(zoneId: string, name: string, team?: string) {
    const desk = byZone.get(zoneId);
    if (!desk) return;
    byZone.delete(zoneId);
    list.push({ id: desk.id, zoneId, name, team });
  }
  for (const house of teamHouses(layout)) {
    const team = teams.get(house.id) ?? teams.get(house.tableId) ?? house.name;
    for (const desk of house.desks) add(desk.zoneId, say("desk.number", { number: desk.number }), team);
  }
  for (const zone of layout.zones) if (zone.kind === "private") add(zone.id, zone.name);
  return list;
}

export function deskList(layout: Layout | null, places: readonly Place[], source: Pick<OfficeDesksState, "loading" | "error" | "desks" | "configVersion">, say: Say): Listed<FreeDesk> {
  if (source.loading) return { state: "loading" };
  if (source.error || !source.configVersion) return { state: "failed" };
  if (!layout) return { state: "loading" };
  return { state: "ready", items: freeDesks(layout, places, source.desks, say) };
}

export function findDesks(desks: readonly FreeDesk[], typed: string) {
  const terms = typed.trim().split(/\s+/).filter(Boolean);
  return desks.filter(desk => terms.every(term => foundParts([desk.team, desk.name].join(" "), term).some(part => part.found)));
}
