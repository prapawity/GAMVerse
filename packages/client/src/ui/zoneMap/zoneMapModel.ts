import type { RoomLayout, RoomLayoutZone } from "@gammyverse/shared";
import { tenTeamPlaces, formatTenTeamLabel } from "../../tenTeamLabels";
import { groupTeamZones } from "../../teamZones";

/** Coarse categories drawn on the zone map; colours live in zoneMapPicture.css. */
export type ZoneMapCategory = "team" | "meeting" | "townhall" | "restroom" | "common" | "room";
export type ZoneMapRect = { x: number; z: number; width: number; depth: number };
export type ZoneMapSeat = ZoneMapRect & { id: string; label: string };
export type ZoneMapRegion = ZoneMapRect & {
  id: string;
  label: string;
  teamNumber?: number;
  category: ZoneMapCategory;
  /** Individual desk rooms inside a team region. */
  seats: ZoneMapSeat[];
};

const TOWN_HALL_NAME = /town\s*hall/i;
const MEETING_NAME = /meeting/i;

function zoneCategory(zone: RoomLayoutZone): ZoneMapCategory {
  if (zone.kind === "restroom") return "restroom";
  if (zone.kind === "private") return "room";
  if (zone.kind === "place") return "common";
  if (zone.id.includes("townhall") || TOWN_HALL_NAME.test(zone.name)) return "townhall";
  return MEETING_NAME.test(zone.name) || zone.id.startsWith("meeting-") ? "meeting" : "common";
}

/**
 * Collapses the detailed layout into a few readable regions: one block per team
 * (with its desks as seats) and one block per shared room.
 */
export function buildZoneMapRegions(zones: readonly RoomLayoutZone[], layout?: Pick<RoomLayout, "zones" | "floors">, language: "th" | "en" = "en"): ZoneMapRegion[] {
  const labels = new Map<string, { label: string; teamNumber: number }>();
  for (const place of layout ? tenTeamPlaces(layout) : []) {
    labels.set(place.teamId, { label: formatTenTeamLabel(place, "team", language), teamNumber: place.number });
    if (place.meetingZone) labels.set(place.meetingId, { label: formatTenTeamLabel(place, "meeting", language), teamNumber: place.number });
  }
  const { teams, otherZones } = groupTeamZones(zones, layout?.floors);
  const regions: ZoneMapRegion[] = otherZones.map(zone => ({
    id: zone.id, label: zone.name, ...labels.get(zone.id), category: labels.has(zone.id) ? "meeting" : zoneCategory(zone),
    x: zone.x, z: zone.z, width: zone.width, depth: zone.depth, seats: [],
  }));
  for (const { id, label, legacy, members, ...bounds } of teams) {
    regions.push({
      id, label, ...labels.get(id), category: "team", ...bounds,
      seats: members.map((zone) => ({ id: zone.id, label: zone.ownerUsername?.trim() || (legacy ? zone.name : zone.name.match(/(Office\s+\d+)$/i)?.[1] || zone.name), x: zone.x, z: zone.z, width: zone.width, depth: zone.depth })),
    });
  }
  return regions;
}

/** Map extents; the layout's own dimensions win over the campus default. */
export function zoneMapViewBox(layout: Pick<RoomLayout, "dimensions"> | null, fallback: { width: number; depth: number }) {
  const { width, depth } = layout?.dimensions ?? fallback;
  return { minX: -width / 2, minZ: -depth / 2, width, depth };
}
