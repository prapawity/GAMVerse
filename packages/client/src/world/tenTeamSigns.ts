import { countMeetingRoomSeats, type RoomLayout } from "@gammyverse/shared";
import { tenTeamPlaces, formatTenTeamLabel, meetingSignLabel } from "../tenTeamLabels";

type Area = { x: number; z: number; width: number; depth: number };
export type TenTeamSignPlace = { id: string; kind: "team" | "meeting"; area: Area; text: string; shortText: string; colour: string };
const geometryByLayout = new WeakMap<RoomLayout, ReturnType<typeof geometry>>();
const bounds = (parts: readonly Area[]): Area => {
  const west = Math.min(...parts.map(p => p.x - p.width / 2)), east = Math.max(...parts.map(p => p.x + p.width / 2));
  const north = Math.min(...parts.map(p => p.z - p.depth / 2)), south = Math.max(...parts.map(p => p.z + p.depth / 2));
  return { x: (west + east) / 2, z: (north + south) / 2, width: east - west, depth: south - north };
};
function geometry(layout: RoomLayout) {
  const teams = tenTeamPlaces(layout);
  return { teams, seats: teams.length ? countMeetingRoomSeats(layout.zones, layout.props) : {} };
}
/** The two signs of each team use their actual buildings, never the rectangle enclosing the whole compound. */
export function tenTeamSignPlaces(layout: RoomLayout, language: "th" | "en"): TenTeamSignPlace[] {
  let data = geometryByLayout.get(layout);
  if (!data) { data = geometry(layout); geometryByLayout.set(layout, data); }
  return data.teams.flatMap(place => {
    const common = { colour: place.meetingZone?.color ?? "#61718f" };
    const team: TenTeamSignPlace = { ...common, id: place.teamId, kind: "team", area: bounds(place.officeFloors), text: formatTenTeamLabel(place, "team", language), shortText: formatTenTeamLabel(place, "team", language, true) };
    return [team, ...(place.meetingZone ? [{ ...common, id: place.meetingId, kind: "meeting" as const, area: place.meetingZone, text: meetingSignLabel(place.number, data.seats[place.meetingId] ?? 0, language), shortText: meetingSignLabel(place.number, data.seats[place.meetingId] ?? 0, language, true) }] : [])];
  });
}
