import { shipAsset } from "./shipSubstitutes.js";
import { campusStarterPlacements, type StarterPlacement } from "./campusFurnishingTemplates.js";
import { SHALLOW_TEAM_MEETING_DEPTH_M, TEAM_MEETING_MIN_WIDTH_M, TEAM_MEETING_PROP_BUDGET_COUNT } from "./campusTeamMeetingTemplate.js";
import { CIVIC_TOWNHALL_PROP_BUDGET_COUNT } from "./campusCivicRoomTemplates.js";
import { MAX_OFFICE_PROPS } from "./officePropLimits.js";
import { studioOrdinals } from "./campusStudioVariety.js";
import { MEETING_SHOWCASE_COUNT, meetingShowcasePlacements } from "./campusMeetingShowcase.js";
import { outdoorShowcaseProps } from "./campusOutdoorShowcase.js";

import { ROOM_PROP_CATALOG, roomPropPlacementSupport, type RoomLayout, type RoomLayoutProp, type RoomLayoutZone } from "./roomLayout.js";

const MAX_STARTER_ROOM_PROPS_COUNT = 72;
const DEFAULT_ROTATION_RAD = 0;
const PROP_LIMIT_LABEL = "This furnished starter exceeds the office prop limit. Choose fewer people or Empty interiors.";
const ROOM_BUDGET_LABEL = "The starter room exceeds its furnishing budget.";
const MISSING_ASSET_LABEL = "A starter furnishing asset is unavailable.";
const MISSING_SUPPORT_LABEL = "A starter furnishing needs a compatible supporting surface.";
const OUTSIDE_ROOM_LABEL = "A starter furnishing does not fit inside its room.";

function starterProp(zone: RoomLayoutZone, placement: StarterPlacement, placed: readonly RoomLayoutProp[]): RoomLayoutProp {
  const asset = shipAsset(placement.asset);
  const catalog = ROOM_PROP_CATALOG.find(item => item.asset === asset);
  if (!catalog) throw new Error(MISSING_ASSET_LABEL);
  const prop: RoomLayoutProp = {
    id: `${zone.id}-starter-${placement.key}`, asset: catalog.asset,
    x: zone.x + placement.xM, z: zone.z + placement.zM, rotation: placement.rotationRad ?? DEFAULT_ROTATION_RAD,
    width: catalog.width, depth: catalog.depth, collision: placement.collision ?? catalog.collision,
  };
  assertFitsRoom(zone, prop);
  if (placement.elevationM !== undefined && !placement.supported) prop.elevation = placement.elevationM;
  if (placement.supported) {
    const support = roomPropPlacementSupport(placed, prop.asset, prop.x, prop.z, prop.rotation);
    if (!support) throw new Error(MISSING_SUPPORT_LABEL);
    prop.elevation = support.elevation;
  }
  return prop;
}

function assertFitsRoom(zone: RoomLayoutZone, prop: RoomLayoutProp) {
  const cos = Math.abs(Math.cos(prop.rotation));
  const sin = Math.abs(Math.sin(prop.rotation));
  const halfWidthM = (prop.width * cos + prop.depth * sin) / 2;
  const halfDepthM = (prop.width * sin + prop.depth * cos) / 2;
  if (Math.abs(prop.x - zone.x) + halfWidthM >= zone.width / 2 || Math.abs(prop.z - zone.z) + halfDepthM >= zone.depth / 2) throw new Error(`${OUTSIDE_ROOM_LABEL} (${zone.id} ${prop.id})`);
}

/** Creation-only: append starter objects to a fresh generated layout, preserving its landscaping. */
/** People a shared room seats: every private room for the Town Hall, the matching team's rooms for "Meeting N". */
function starterSeatCount(layout: RoomLayout, zone: RoomLayoutZone): number | undefined {
  if (zone.id === "shared-townhall") return layout.zones.filter((item) => item.kind === "private").length || undefined;
  const team = /^meeting-(?:north|south)-/.test(zone.id) ? /^Meeting (\d+)$/.exec(zone.name)?.[1] : undefined;
  if (!team) return undefined;
  return layout.zones.filter((item) => item.id.startsWith(`team-${team}-office-`)).length || undefined;
}

export function appendCampusStarterProps(layout: RoomLayout, officeOffset?: number): RoomLayoutProp[] {
  const props = [...layout.props];
  const ordinals = studioOrdinals(layout.zones);
  for (const zone of layout.zones) {
    const placements = [...campusStarterPlacements(zone, starterSeatCount(layout, zone), ordinals.get(zone.id), officeOffset)];
    const roomBudget = zone.id === "shared-townhall" ? CIVIC_TOWNHALL_PROP_BUDGET_COUNT
      : /^meeting-(north|south)-/.test(zone.id) && zone.width >= TEAM_MEETING_MIN_WIDTH_M && zone.depth >= SHALLOW_TEAM_MEETING_DEPTH_M ? TEAM_MEETING_PROP_BUDGET_COUNT : MAX_STARTER_ROOM_PROPS_COUNT;
    if (placements.length > roomBudget) throw new Error(ROOM_BUDGET_LABEL);
    // Team meeting rooms also show a run of mid-size ship props (campusMeetingShowcase.ts), after their own furniture.
    if (officeOffset !== undefined && /^meeting-(north|south)-/.test(zone.id)) {
      const index = layout.zones.filter((item) => /^meeting-(north|south)-/.test(item.id)).indexOf(zone);
      placements.push(...meetingShowcasePlacements(zone, placements, zone.id.includes("north") ? 1 : -1, officeOffset + index * MEETING_SHOWCASE_COUNT));
    }
    if (props.length + placements.length > MAX_OFFICE_PROPS) throw new Error(PROP_LIMIT_LABEL);
    const roomProps: RoomLayoutProp[] = [];
    for (const placement of placements) roomProps.push(starterProp(zone, placement, roomProps));
    props.push(...roomProps);
  }
  // The ship props no room holds stand beside the roads (campusOutdoorShowcase.ts), within the office prop limit.
  if (officeOffset !== undefined) props.push(...outdoorShowcaseProps(layout, props, officeOffset).slice(0, Math.max(0, MAX_OFFICE_PROPS - props.length)));
  if (props.length > MAX_OFFICE_PROPS) throw new Error(PROP_LIMIT_LABEL);
  return props;
}

/**
 * Clears every private studio and furnishes it again with its office-unique variant (campusStudioVariety.ts), keeping
 * every prop outside the studios. Used once to refurnish offices created before studios were made unique.
 */
export function refurnishCampusStudios(layout: RoomLayout, props: readonly RoomLayoutProp[], officeOffset?: number): RoomLayoutProp[] {
  const studios = layout.zones.filter((zone) => zone.kind === "private");
  const inside = (prop: RoomLayoutProp, zone: RoomLayoutZone) => Math.abs(prop.x - zone.x) < zone.width / 2 && Math.abs(prop.z - zone.z) < zone.depth / 2;
  const kept = props.filter((prop) => !studios.some((zone) => inside(prop, zone)));
  const ordinals = studioOrdinals(layout.zones);
  const furnished = [...kept];
  for (const zone of studios) {
    const roomProps: RoomLayoutProp[] = [];
    for (const placement of campusStarterPlacements(zone, undefined, ordinals.get(zone.id), officeOffset)) roomProps.push(starterProp(zone, placement, roomProps));
    furnished.push(...roomProps);
  }
  if (furnished.length > MAX_OFFICE_PROPS) throw new Error(PROP_LIMIT_LABEL);
  return furnished;
}
