import { houseRect as rectOf, nearHouseEdge as near, HOUSE_WALL_REACH_M as WALL_REACH_M, type HouseRect as Rect, type House, type RoomLayout } from "@gammyverse/shared";
export { findHouses, houseAt, buildingAt, type House } from "@gammyverse/shared";
import { personSettings } from "../../settings/browserSettings";
import { tenTeamLabels, tenTeamPlaces, meetingSignLabel } from "../../tenTeamLabels";
import { groupTeamZones } from "../../teamZones";

export type HouseDoor = { x: number; z: number; /** Direction out of the house: one of ±x, ±z. */ out: readonly [number, number]; widthM: number; topY: number; wallThicknessM: number; label: string; labels?: Readonly<Record<"th" | "en", string>>; open: boolean };

/** The name people know a place by: the team whose desks are there, or else the largest named room. */
export function placeName(layout: Pick<RoomLayout, "zones"> & Partial<Pick<RoomLayout, "floors">>, x: number, z: number, house: readonly Rect[]): string {
  for (const team of groupTeamZones(layout.zones, layout.floors).teams) if (house.some((part) => team.x > part.left && team.x < part.right && team.z > part.top && team.z < part.bottom)) return team.label;
  const here = layout.zones.filter((zone) => { const rect = rectOf(zone); return x > rect.left - 0.6 && x < rect.right + 0.6 && z > rect.top - 0.6 && z < rect.bottom + 0.6; }).sort((a, b) => b.width * b.depth - a.width * a.depth);
  return here[0]?.name ?? "";
}

/** Exterior entrances and the signed meeting doors along residential corridors. */
export function houseDoors(layout: RoomLayout, houses: readonly House[]): HouseDoor[] {
  const walls = new Map(layout.walls.map((wall) => [wall.id, wall]));
  const english = new Map(tenTeamLabels(layout, "en")), thai = new Map(tenTeamLabels(layout, "th"));
  const meetingDoors = new Map<string, string>();
  for (const place of tenTeamPlaces(layout)) if (place.meetingZone) {
    meetingDoors.set(`${place.teamId}-table-door-s`, place.meetingId);
    meetingDoors.set(`${place.teamId}-meeting-door`, place.meetingId);
    english.set(place.meetingId, meetingSignLabel(place.number, 0, "en", true));
    thai.set(place.meetingId, meetingSignLabel(place.number, 0, "th", true));
  }
  return layout.doors.flatMap((door): HouseDoor[] => {
    const wall = walls.get(door.wallId);
    if (!wall) return [];
    const flat = wall.axis === "horizontal", x = wall.x + (flat ? door.offset : 0), z = wall.z + (flat ? 0 : door.offset);
    const meeting = meetingDoors.get(door.id);
    const corridor = meeting && door.id.endsWith("-meeting-door");
    for (const house of houses) {
      const rect = rectOf(house), inside = x > rect.left - WALL_REACH_M && x < rect.right + WALL_REACH_M && z > rect.top - WALL_REACH_M && z < rect.bottom + WALL_REACH_M;
      const edge = flat ? near(z, rect.top, WALL_REACH_M) || near(z, rect.bottom, WALL_REACH_M) : near(x, rect.left, WALL_REACH_M) || near(x, rect.right, WALL_REACH_M);
      if (!inside || (!edge && !corridor)) continue;
      const out: readonly [number, number] = flat ? [0, corridor ? 1 : Math.sign(z - house.z) || 1] : [Math.sign(x - house.x) || 1, 0];
      const shownId = meeting ?? (door.id.endsWith("-door-front") ? door.id.slice(0, -"-door-front".length) : "");
      const labels = english.has(shownId) ? { en: english.get(shownId)!, th: thai.get(shownId)! } : undefined;
      const fallback = placeName(layout, x - out[0] * 0.8, z - out[1] * 0.8, houses.filter((part) => part.building === house.building).map(rectOf));
      return [{ x, z, out, widthM: door.width, topY: house.topY, wallThicknessM: wall.thickness, ...(labels ? { labels } : {}), get label() { return labels?.[personSettings.shown().language] ?? fallback; }, open: door.kind === "opening" }];
    }
    return [];
  });
}
