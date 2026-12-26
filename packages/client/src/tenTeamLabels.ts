import { readVillageTeamFloor, teamNameFromDeskName, TEN_TEAM_COUNT, villageTeamNumber, type RoomLayout, type RoomLayoutFloor, type RoomLayoutZone } from "@gammyverse/shared";

type Language = "th" | "en";
type Layout = Pick<RoomLayout, "zones" | "floors">;
export type TenTeamPlace = { teamId: string; meetingId: string; number: number; name: string; meetingName?: string; officeFloors: readonly RoomLayoutFloor[]; meetingZone?: RoomLayoutZone };

function unnumbered(name: string, number: number): string {
  const count = villageTeamNumber(number), prefix = count + " ";
  for (const role of ["Meeting room", "ห้องประชุม"]) {
    const shown = `${role} ${count} · `;
    if (name.startsWith(shown)) return name.slice(shown.length);
  }
  const plain = name.startsWith(prefix) ? name.slice(prefix.length) : name;
  const repeated = `${count} · `;
  return plain.startsWith(repeated) ? plain.slice(repeated.length) : plain.startsWith("· ") ? plain.slice(2) : plain;
}

/** Saved paired office floors distinguish this layout from earlier ten-team villages. No path grid is built to read labels. */
export function tenTeamPlaces(layout: Layout): TenTeamPlace[] {
  const offices = new Map<string, RoomLayoutFloor[]>();
  for (const floor of layout.floors ?? []) {
    const part = readVillageTeamFloor(floor.id);
    if (part?.paired && part.kind === "office") offices.set(part.teamId, [...(offices.get(part.teamId) ?? []), floor]);
  }
  const teams = Array.from({ length: TEN_TEAM_COUNT }, (_, i) => ({ number: i + 1, teamId: `team-${i + 1}` }));
  if (!teams.every(({ teamId }) => offices.has(teamId))) return [];
  return teams.map(({ number, teamId }) => {
    const meetingId = `${teamId}-table`, meetingZone = layout.zones.find(zone => zone.id === meetingId && zone.kind === "meeting");
    const deskName = layout.zones.filter(zone => zone.kind === "private" && zone.id.startsWith(`${teamId}-office-`)).map(zone => teamNameFromDeskName(zone.name)).find(name => name !== null);
    // Desk names retain the team name even when a meeting room is renamed or removed.
    const name = unnumbered(deskName ?? meetingZone?.name ?? teamId, number);
    return { teamId, meetingId, number, name, officeFloors: offices.get(teamId)!, ...(meetingZone ? { meetingZone, meetingName: unnumbered(meetingZone.name, number) } : {}) };
  });
}

/** One set of words for panels, the whole-office map and signs in the world. */
export function formatTenTeamLabel(place: Pick<TenTeamPlace, "name" | "number" | "meetingName">, kind: "team" | "meeting", language: Language, short = false): string {
  const role = language === "th" ? kind === "team" ? "ทีม" : "ห้องประชุม" : kind === "team" ? "Team" : "Meeting room";
  const label = `${role} ${villageTeamNumber(place.number)}`;
  return short ? label : `${label} · ${kind === "meeting" ? place.meetingName ?? place.name : place.name}`;
}
export function meetingSignLabel(number: number, seats: number, language: Language, short = false): string {
  const label = `${language === "th" ? "ประชุม" : "Meeting"} ${villageTeamNumber(number)}`;
  return short ? label : `${label} · ${seats} ${language === "th" ? "ที่นั่ง" : seats === 1 ? "seat" : "seats"}`;
}
export function tenTeamLabels(layout: Layout, language: Language): ReadonlyMap<string, string> {
  return new Map(tenTeamPlaces(layout).flatMap(place => [
    [place.teamId, formatTenTeamLabel(place, "team", language)] as const,
    ...(place.meetingZone ? [[place.meetingId, formatTenTeamLabel(place, "meeting", language)] as const] : []),
  ]));
}
/** A display projection. Saved names and server room IDs retain their original values. */
export function withTenTeamNames(layout: RoomLayout, language: Language): RoomLayout {
  const names = tenTeamLabels(layout, language);
  if (!names.size) return layout;
  return { ...layout, zones: layout.zones.map(zone => names.has(zone.id) ? { ...zone, name: names.get(zone.id)! } : zone) };
}
