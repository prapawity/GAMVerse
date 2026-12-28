import { keepRoadVehicleSpot } from "./campusRoadVehicleSelection.js";
import { appendCampusCivicHangouts } from "./campusCivicHangout.js";
import { campusCivicDesign } from "./campusCivicDesign.js";
import { TRANSPORTERS } from "./transporters.js";
import { STUDIO_SIZE_M } from "./campusPrivateRoomTemplate.js";
import { appendCampusCityBlocks } from "./campusCityBlocks.js";
import { campusRoomStyle } from "./campusRoomStyles.js";
import { MAX_OFFICE_PROPS } from "./mapLimits.js";
import { placeCampusFinishedBuildings } from "./campusFinishedBuildings.js";
import { campusRestroomFixtures } from "./campusFurnishingTemplates.js";
import { RESTROOM_DEPTH_M, RESTROOM_WIDTH_M } from "./campusRestroomFixtures.js";
import { roadsideVergePoints } from "./campusRoadNetwork.js";
import { appendCampusCivicParkProps } from "./campusCivicPark.js";
import { CIVIC_LOT_DEPTH_M, COMPACT_AVENUE_WIDTH_M, COMPACT_SIDE_VERGE_M, COMPACT_HULL_VERGE_M, LOBBY_D_M, LOBBY_W_M, TOWNHALL_D_M, TOWNHALL_W_M, COMPACT_ROOM_DEPTH_M, COMPACT_ROOM_WIDTH_M, COMPACT_TEAM_GAP_M, COMPACT_TEAM_ROAD_Z_M, compactBandWidth, compactCivicRow, planCompactCampus } from "./campusCompactPlan.js";
import { campusLoopRoads } from "./campusLoopRoads.js";
import { formatTemplateRoadways } from "./templateRoadwayFormat.js";
import { ROOM_PROP_CATALOG, roomPropDefinition, type RoomLayout, type RoomLayoutDoor, type RoomLayoutProp, type RoomLayoutWall, type RoomLayoutZone } from "./roomLayout.js";

export interface CampusMapGeneratorInputs {
  totalPeople: number;
  peoplePerTeam: number;
  teamCount: number;
  /** Optional display names for generated teams, in team-number order. */
  teamNames?: readonly string[];
  /** Optional seed for repeatable map previews and tests. */
  seed?: number;
  /** New office drafts reserve a meeting room for every team. Older plans keep their original rows. */
  completeTeamMeetings?: boolean;
}

export interface GeneratedCampusMap {
  layout: RoomLayout;
  dimensions: { width: number; depth: number };
  privateRoomCount: number;
  teamCount: number;
}

const ROOM_SIZE = STUDIO_SIZE_M;
const TEAM_GAP = 4;
const CENTRAL_ROAD = 8;
const CITY_GAP_M = 48;
const CITY_CENTER_GAP_M = 48;
// Compact campus (6–10 teams, up to 15 people each): sized by planCompactCampus, civic row by compactCivicRow.
const MAX_SAVED_MAP_WIDTH_M = 1000;
const MAP_DEPTH = 260;
const TOP_TEAM_START_Z = -104;
const BOTTOM_TEAM_START_Z = 60;
const MEETING_EDGE_ROAD_Z = 108;
// Reserve the perimeter road and its roadside verge outside the room blocks.
const PERIMETER_RESERVE_M = 32;
// Meeting rooms fit a team around two table groups; anything larger wastes
// outdoor space that the street network and finished buildings now use.
const MEETING_ROOM_WIDTH_M = 24;
const MEETING_ROOM_DEPTH_M = 14;
const TEAM_MEETING_MAX_WIDTH_M = 48;
const TEAM_MEETING_GAP_M = 4;
const PERIMETER_ROAD_INSET_M = 8;
// Outer verge plus the ring street: the strip every room must stay clear of.
const MAP_EDGE_VERGE_M = 4;
const RING_STREET_WIDTH_M = 8;
const TEAM_MEETING_GAP_DECOR_ASSET = "vx-flower-bed-mixed-green";
const SMALL_MEETING_WIDTH_M = 20;
const GENERIC_ROOM_COLUMNS = 3;
const LARGE_TEAM_ROOM_COLUMNS = 4;
export const CAMPUS_MAX_TEAM_PEOPLE = 16;
const CAMPUS_MAX_ZONE_COUNT = 250;
const CAMPUS_SHARED_ZONE_COUNT = 5;
const LEGACY_TEAM_MEETING_COUNT = 10;
/** Creation reserves a meeting room for every team and keeps the legacy spare rooms on small campuses. */
export const campusTeamZonesFit = (teams: number, desks: number): boolean =>
  Number.isSafeInteger(teams) && teams > 0 && Number.isSafeInteger(desks) && desks > 0 && desks <= CAMPUS_MAX_TEAM_PEOPLE
  && teams * desks + Math.max(LEGACY_TEAM_MEETING_COUNT, teams) + CAMPUS_SHARED_ZONE_COUNT <= CAMPUS_MAX_ZONE_COUNT;
const MAX_THREE_COLUMN_TEAM_PEOPLE = 12;
const SMALL_MEETING_DEPTH_M = 16;
// "Meeting L" is larger than the small meeting room and stands in the forest corner beside its team rows.
const LARGE_MEETING_WIDTH_M = 28;
const LARGE_MEETING_DEPTH_M = 20;
const OUTDOOR_FLOOR_COVERAGE = 0.09;
const MAX_ROADSIDE_LANDSCAPING_PROPS = 1200;
// Street furniture rhythm along the kerb, in metres.
const STREET_LIGHT_SPACING_M = 18;
const STREET_BIN_SPACING_M = 24;
const STREET_FURNITURE_OFFSET_M = 1.2;
const STREET_LIGHT_LIMIT = 120;
// Utility poles reuse the 5 m park lamp post until a dedicated pole model exists.
// Street trees alternate between a broadleaf and a conifer; accents are flower beds and benches.
const ROADSIDE_TREE_ASSETS = ["vx-tree-round-lime", "vx-tree-tall-green"] as const;
const ROADSIDE_ACCENT_ASSETS = ["vx-flower-bed-mixed-green", "vx-bench-slat-oak"] as const;
const ROADSIDE_TREE_SPACING_M = 9;
const ROADSIDE_TREE_OFFSET_M = 2.2;
const ROADSIDE_TREE_LIMIT = 160;
// Clear distance kept between a parked car and any doorway.
const VEHICLE_DOOR_CLEARANCE_M = 7;
/** Half a car's length plus a margin from the map edge. */
const VEHICLE_EDGE_CLEARANCE_M = 4;
/** Closest two parked transporters may stand, centre to centre. */
const VEHICLE_MIN_GAP_M = 5;
const UTILITY_POLE_ASSET = "vx-street-lamp-steel";
const UTILITY_POLE_SPACING_M = 36;
const UTILITY_POLE_OFFSET_M = 2.6;
const UTILITY_POLE_LIMIT = 60;
// Landscaping keeps this much distance from a finished building's walls.
const FINISHED_BUILDING_PLANTING_CLEARANCE_M = 0.9;
const COLORS = ["#ffb703", "#fb8500", "#219ebc", "#8ecae6", "#70c1b3", "#b8a1d9", "#e5989b", "#84a59d", "#f6bd60", "#90be6d"];
// Lightened tints of brand palette colors 2–5 for generated room walls.
const TEMPLATE_WALL_COLORS = ["#63bbd0", "#acd8ec", "#ffcf5c", "#fcaa4d"];

// Themed walls can be visually busy when repeated across private offices;
// use them only in meeting rooms where a stronger identity helps.

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function addZone(layout: RoomLayout, zone: RoomLayoutZone, doorSide: "north" | "east" | "south" | "west" = "south") {
  const wallColor = campusRoomStyle(zone)?.wallColor ?? TEMPLATE_WALL_COLORS[layout.zones.length % TEMPLATE_WALL_COLORS.length]!;
  layout.zones.push(zone);
  const halfW = zone.width / 2;
  const halfD = zone.depth / 2;
  const inset = 0.09;
  const wallBase = zone.id;
  const entranceWallId = `${wallBase}-wall-${doorSide[0]}`;
  const makeWall = (side: "n" | "e" | "w" | "s", axis: RoomLayoutWall["axis"], x: number, z: number, length: number): RoomLayoutWall => {
    // Spaceship theme: generated walls carry no wall model; they draw their ship finish (panels or hull).
    return { id: `${wallBase}-wall-${side}`, axis, x, z, length, thickness: 0.18, height: 2.5, color: wallColor };
  };
  const walls: RoomLayoutWall[] = [
    makeWall("n", "horizontal", zone.x, zone.z - halfD + inset, zone.width),
    makeWall("e", "vertical", zone.x + halfW - inset, zone.z, zone.depth),
    makeWall("w", "vertical", zone.x - halfW + inset, zone.z, zone.depth),
    makeWall("s", "horizontal", zone.x, zone.z + halfD - inset, zone.width),
  ];
  if (doorSide === "east") walls[1]!.id = entranceWallId;
  else if (doorSide === "north") walls[0]!.id = entranceWallId;
  else if (doorSide === "west") walls[2]!.id = entranceWallId;
  layout.walls.push(...walls);
  // Generated zones are rooms, so give each one a real animated door. Keep
  // private offices and restrooms to a human-sized single leaf; shared rooms
  // get a wider double-leaf entrance. Use the same entrance id shape as the
  // map editor so renderers can resolve the owning zone for swing direction.
  const wallLength = doorSide === "east" || doorSide === "west" ? zone.depth : zone.width;
  const isPrivateEntry = zone.kind === "private" || zone.kind === "restroom";
  const width = Math.min(isPrivateEntry ? 1.2 : 2.4, wallLength / 3);
  layout.doors.push({
    id: `${wallBase}-entrance-1`,
    wallId: entranceWallId,
    offset: 0,
    width,
    kind: "door",
    leaves: isPrivateEntry ? 1 : 2,
  });
}


/** Areas of the civic row that finished buildings must leave alone: the park and field lots and the lawn in front of each restroom door. */
function compactCivicLotReservations(mapWidth: number) {
  const civic = compactCivicRow(mapWidth);
  return [
    { x: civic.park.x, z: 0, width: civic.park.width, depth: CIVIC_LOT_DEPTH_M },
    { x: civic.field.x, z: 0, width: civic.field.width, depth: CIVIC_LOT_DEPTH_M },
    { x: civic.restroomWestX, z: -(RESTROOM_DEPTH_M / 2 + 3), width: RESTROOM_WIDTH_M + 4, depth: 6 },
    { x: civic.restroomEastX, z: -(RESTROOM_DEPTH_M / 2 + 3), width: RESTROOM_WIDTH_M + 4, depth: 6 },
  ];
}

/**
 * Rows pair up: rows 0 and 1 face each other across an alley (doors south and north), rows 1 and 2 stand back to back.
 * Halves the alleys a team block needs.
 */
export function teamRowOffsetM(row: number, roomDepthM: number, alleyM: number) {
  return row * roomDepthM + Math.ceil(row / 2) * alleyM;
}

function addProp(layout: RoomLayout, id: string, templateAsset: string, x: number, z: number, rotation = 0, collisionOverride?: boolean, elevation?: number) {
  const asset = templateAsset;
  const definition = roomPropDefinition(asset);
  if (!definition) return;
  layout.props.push({
    id, asset, x, z, rotation,
    collision: collisionOverride ?? definition.collision,
    width: definition.width,
    depth: definition.depth,
    ...(elevation !== undefined ? { elevation } : {}),
  });
}

/** Build a compact, symmetric campus plan with road vehicles and landscaping. */
export function generateCampusMap(input: CampusMapGeneratorInputs): GeneratedCampusMap {
  const { totalPeople, peoplePerTeam, teamCount, completeTeamMeetings = false } = input;
  if (![totalPeople, peoplePerTeam, teamCount].every((value) => Number.isInteger(value) && value > 0)) throw new Error("Enter positive whole numbers for people and teams.");
  if (totalPeople !== peoplePerTeam * teamCount) throw new Error("Total people must equal people per team × team count.");
  if (peoplePerTeam > CAMPUS_MAX_TEAM_PEOPLE) throw new Error(`This layout supports up to ${CAMPUS_MAX_TEAM_PEOPLE} private rooms per team.`);
  const zonesFit = completeTeamMeetings ? campusTeamZonesFit(teamCount, peoplePerTeam)
    : peoplePerTeam * teamCount + LEGACY_TEAM_MEETING_COUNT + CAMPUS_SHARED_ZONE_COUNT <= CAMPUS_MAX_ZONE_COUNT;
  if (!zonesFit) throw new Error("These inputs create more zones or walls than one office map can save. Reduce the team count or team size.");
  if (input.teamNames && (input.teamNames.length !== teamCount || input.teamNames.some((name) => typeof name !== "string" || !name.trim() || name.trim().length > 22))) {
    throw new Error("Enter a name of up to 22 characters for every team.");
  }

  const topTeams = Math.ceil(teamCount / 2);
  const bottomTeams = teamCount - topTeams;
  // Split odd rows in opposite directions so the top and bottom halves mirror.
  const leftTop = Math.floor(topTeams / 2);
  const rightTop = topTeams - leftTop;
  const leftBottom = Math.ceil(bottomTeams / 2);
  const rightBottom = bottomTeams - leftBottom;
  const leftCount = Math.max(leftTop, leftBottom);
  const rightCount = Math.max(rightTop, rightBottom);
  // At most four rows keep every room between the two team avenues. Small
  // teams reserve their populated columns rather than a full 32 m block.
  const genericColumns = Math.min(peoplePerTeam, peoplePerTeam <= MAX_THREE_COLUMN_TEAM_PEOPLE ? GENERIC_ROOM_COLUMNS : LARGE_TEAM_ROOM_COLUMNS);
  const teamWidthM = ROOM_SIZE * genericColumns;
  const largestSideCount = Math.max(leftCount, rightCount);
  const availableSideSpanM = (MAX_SAVED_MAP_WIDTH_M - PERIMETER_RESERVE_M - CITY_CENTER_GAP_M) / 2;
  const cityGapM = Math.max(TEAM_GAP, Math.min(CITY_GAP_M, Math.floor((availableSideSpanM - largestSideCount * teamWidthM) / Math.max(1, largestSideCount - 1))));
  const leftSpan = leftCount * teamWidthM + Math.max(0, leftCount - 1) * cityGapM;
  const rightSpan = rightCount * teamWidthM + Math.max(0, rightCount - 1) * cityGapM;
  // Campuses of 6–10 teams (up to 15 people each) use the compact town layout; the plan picks how many room columns each team
  // gets so the whole map stays close to square. Anything else keeps the original sparse layout.
  const compactPlan = planCompactCampus(teamCount, peoplePerTeam);
  const compactCampus = compactPlan !== null;
  const width = compactPlan ? compactPlan.width : Math.max(224, 2 * Math.max(leftSpan, rightSpan) + CITY_CENTER_GAP_M) + PERIMETER_RESERVE_M;
  const depth = compactPlan ? compactPlan.depth : MAP_DEPTH + PERIMETER_RESERVE_M;
  const leftStart = -CITY_CENTER_GAP_M / 2 - leftSpan;
  const rightStart = CITY_CENTER_GAP_M / 2;
  const layout: RoomLayout = { version: 1, props: [], zones: [], walls: [], doors: [], roadways: [], dimensions: { width, depth }, spawnPoint: { x: -79, z: 20 } };

  // Team block centres, so each team's meeting room can sit directly above or below it.
  const teamCenterX = new Map<number, number>();
  const createTeam = (teamNumber: number, side: "left" | "right", column: number, half: "top" | "bottom") => {
    const compactIndex = half === "top" ? teamNumber - 1 : teamNumber - topTeams - 1;
    const bandCount = half === "top" ? topTeams : bottomTeams;
    const startX = compactPlan
      ? -compactBandWidth(bandCount, compactPlan.columns) / 2 + compactIndex * compactPlan.slotWidthM
      : side === "left" ? leftStart + column * (teamWidthM + cityGapM) : rightStart + column * (teamWidthM + cityGapM);
    const roomWidthM = compactPlan ? COMPACT_ROOM_WIDTH_M : ROOM_SIZE;
    teamCenterX.set(teamNumber, startX + (compactPlan ? compactPlan.columns : genericColumns) * roomWidthM / 2);
    const startZ = compactCampus
      ? half === "top" ? -(COMPACT_TEAM_ROAD_Z_M + COMPACT_AVENUE_WIDTH_M / 2 + compactPlan!.blockDepthM) : COMPACT_TEAM_ROAD_Z_M + COMPACT_AVENUE_WIDTH_M / 2
      : half === "top" ? TOP_TEAM_START_Z : BOTTOM_TEAM_START_Z;
    for (let index = 0; index < peoplePerTeam; index += 1) {
      const columns = compactPlan ? compactPlan.columns : genericColumns;
      const col = index % columns;
      const row = Math.floor(index / columns);
      const rowZ = startZ + ROOM_SIZE / 2 + teamRowOffsetM(row, ROOM_SIZE, TEAM_GAP);
      const roomLabel = String(index + 1).padStart(2, "0");
      const teamName = input.teamNames?.[teamNumber - 1]?.trim() ?? `T${teamNumber}`;
      addZone(layout, {
        id: `team-${teamNumber}-office-${roomLabel}`,
        name: `${teamName} Office ${roomLabel}`,
        kind: "private",
        x: startX + col * roomWidthM + roomWidthM / 2,
        z: rowZ,
        width: roomWidthM,
        depth: ROOM_SIZE,
        color: COLORS[(teamNumber - 1) % COLORS.length]!,
      }, row % 2 === 0 ? "south" : "north");
    }
  };

  for (let index = 0; index < topTeams; index += 1) createTeam(index + 1, index < leftTop ? "left" : "right", index < leftTop ? index : index - leftTop, "top");
  for (let index = 0; index < bottomTeams; index += 1) {
    const teamNumber = topTeams + index + 1;
    createTeam(teamNumber, index < leftBottom ? "left" : "right", index < leftBottom ? index : index - leftBottom, "bottom");
  }

  // Team meeting rooms fill the strip between the edge avenue and
  // perimeter road, with no leftover verge between their walls and either curb.
  const edgeRoadZ = compactPlan ? compactPlan.edgeRoadZ : MEETING_EDGE_ROAD_Z;
  const perimeterRoadZ = depth / 2 - PERIMETER_ROAD_INSET_M;
  const meetingOuterZ = compactPlan ? depth / 2 - COMPACT_HULL_VERGE_M : perimeterRoadZ - CENTRAL_ROAD / 2;
  const edgeHalfRoadM = (compactPlan ? COMPACT_AVENUE_WIDTH_M : CENTRAL_ROAD) / 2;
  const meetingRoomDepth = meetingOuterZ - edgeRoadZ - edgeHalfRoadM;
  const meetingRoomZ = (meetingOuterZ + edgeRoadZ + edgeHalfRoadM) / 2;
  if (compactPlan) {
    // Compact campus: each team has a meeting room as wide as its own slot, so the row of meeting rooms has no gaps.
    for (const [edge, direction, count] of [["north", -1, topTeams], ["south", 1, bottomTeams]] as const) {
      for (let index = 0; index < count; index += 1) {
        const teamNumber = (edge === "north" ? 0 : topTeams) + index + 1;
        addZone(layout, {
          id: `meeting-${edge}-${index + 1}`,
          name: `Meeting ${teamNumber}`,
          kind: "meeting",
          x: teamCenterX.get(teamNumber)!,
          z: direction * meetingRoomZ,
          width: compactPlan.slotWidthM,
          depth: meetingRoomDepth,
          color: "#8ecae6",
        }, edge === "north" ? "south" : "north");
      }
    }
  } else {
    const legacyMeetingsPerEdge = LEGACY_TEAM_MEETING_COUNT / 2;
    const meetingCounts = { north: Math.max(legacyMeetingsPerEdge, completeTeamMeetings ? topTeams : 0), south: Math.max(legacyMeetingsPerEdge, completeTeamMeetings ? bottomTeams : 0) };
    const widestMeetingCount = Math.max(meetingCounts.north, meetingCounts.south);
    const defaultMeetingWidth = Math.min(TEAM_MEETING_MAX_WIDTH_M, (width - 2 * (PERIMETER_ROAD_INSET_M + CENTRAL_ROAD / 2) - (widestMeetingCount - 1) * TEAM_MEETING_GAP_M) / widestMeetingCount);
    // Meeting N sits above (north row) or below (south row) the zone of the team
    // with the same number; a slot without a matching team keeps its default x.
    const meetingXsFor = (edge: "north" | "south") => {
      const defaultMeetingXs = Array.from({ length: meetingCounts[edge] }, (_, index) => (index - (meetingCounts[edge] - 1) / 2) * (defaultMeetingWidth + TEAM_MEETING_GAP_M));
      const aligned = defaultMeetingXs.map((fallback, index) => teamCenterX.get((edge === "north" ? 0 : topTeams) + index + 1) ?? fallback);
      // Use the aligned row only when it is in order, clear of the ring street and leaves room between neighbours.
      const insideRing = aligned.every((x) => Math.abs(x) + defaultMeetingWidth / 2 <= width / 2 - MAP_EDGE_VERGE_M - RING_STREET_WIDTH_M);
      const spaced = aligned.every((x, index) => index === 0 || x - aligned[index - 1]! >= ROOM_SIZE + TEAM_MEETING_GAP_M);
      return insideRing && spaced ? aligned : defaultMeetingXs;
    };
    const meetingXsByEdge = { north: meetingXsFor("north"), south: meetingXsFor("south") };
    // Keep neighbouring rooms apart when team blocks are closer than a default room is wide.
    const meetingRoomWidth = Math.max(ROOM_SIZE, Math.min(defaultMeetingWidth, ...Object.values(meetingXsByEdge).flatMap((xs) => xs.slice(1).map((x, index) => Math.abs(x - xs[index]!) - TEAM_MEETING_GAP_M))));
    let spareMeetingNumber = teamCount;
    for (let index = 0; index < widestMeetingCount; index += 1) {
      for (const [edge, direction] of [["north", -1], ["south", 1]] as const) {
        if (index >= meetingCounts[edge]) continue;
        const teamNumber = edge === "north" ? index + 1 : topTeams + index + 1;
        const matchingTeam = index < (edge === "north" ? topTeams : bottomTeams);
        let meetingNumber = edge === "north" ? index + 1 : index + legacyMeetingsPerEdge + 1;
        if (completeTeamMeetings) meetingNumber = matchingTeam ? teamNumber : ++spareMeetingNumber;
        addZone(layout, {
          id: `meeting-${edge}-${index + 1}`,
          name: `Meeting ${meetingNumber}`,
          kind: "meeting",
          x: meetingXsByEdge[edge][index]!,
          z: direction * meetingRoomZ,
          width: meetingRoomWidth,
          depth: meetingRoomDepth,
          color: "#8ecae6",
        }, edge === "north" ? "south" : "north");
      }
    }
    const meetingGapDecor = roomPropDefinition(TEAM_MEETING_GAP_DECOR_ASSET);
    if (meetingGapDecor) {
      for (const edge of ["north", "south"] as const) {
        const edgeXs = meetingXsByEdge[edge];
        for (let index = 0; index < edgeXs.length - 1; index += 1) {
              addProp(
            layout,
            `campus-meeting-gap-planter-${edge}-${index + 1}`,
            meetingGapDecor.asset,
            (edgeXs[index]! + edgeXs[index + 1]!) / 2,
            (edge === "north" ? -1 : 1) * meetingRoomZ,
            0,
            meetingGapDecor.collision,
          );
        }
      }
    }
  }
  if (compactPlan) {
    // Civic strip, west to east between the side streets, with 4 m of lawn between neighbours: Lobby (spawn), public park
    // (open lot), Restroom, Town Hall, Restroom, football field (open lot). The lots are planted and drawn separately.
    const civic = compactCivicRow(width);
    addZone(layout, { id: "shared-lobby", name: "Lobby", kind: "meeting", x: civic.lobbyX, z: 0, width: LOBBY_W_M, depth: LOBBY_D_M, color: "#8ecae6" }, "east");
    layout.spawnPoint = { x: civic.lobbyX, z: LOBBY_D_M / 2 - 2 };
    addZone(layout, { id: "shared-townhall", name: "Town Hall", kind: "meeting", x: civic.townHallX, z: 0, width: TOWNHALL_W_M, depth: TOWNHALL_D_M, color: "#b8a1d9" });
    for (const [id, x] of [["shared-restroom-west", civic.restroomWestX], ["shared-restroom-east", civic.restroomEastX]] as const) {
      addZone(layout, { id, name: "Restroom", kind: "restroom", x, z: 0, width: RESTROOM_WIDTH_M, depth: RESTROOM_DEPTH_M, color: "#70c1b3" }, "north");
    }
  } else {
    addZone(layout, { id: "shared-townhall", name: "Town Hall", kind: "meeting", x: -79, z: 0, width: TOWNHALL_W_M, depth: TOWNHALL_D_M, color: "#b8a1d9" });
    addZone(layout, { id: "shared-cafeteria", name: "Cafeteria", kind: "meeting", x: -29, z: 0, width: 38, depth: 46, color: "#f6bd60" });
    addZone(layout, { id: "shared-restroom-west", name: "Restroom", kind: "restroom", x: 26, z: 0, width: RESTROOM_WIDTH_M, depth: RESTROOM_DEPTH_M, color: "#70c1b3" });
    addZone(layout, { id: "shared-lounge", name: "Lounge", kind: "meeting", x: 63, z: 0, width: 28, depth: 34, color: "#90be6d" });
    addZone(layout, { id: "shared-restroom-east", name: "Restroom", kind: "restroom", x: 98, z: 0, width: RESTROOM_WIDTH_M, depth: RESTROOM_DEPTH_M, color: "#70c1b3" });  }

  // Add the furnished restroom plan here; the empty-interior draft removes
  // these starter fixtures when composing the new office.
  for (const zone of layout.zones.filter((item) => item.kind === "restroom")) {
    const entrance = layout.doors.find((door) => door.id === `${zone.id}-entrance-1`);
    const entranceWall = layout.walls.find((wall) => wall.id === entrance?.wallId);
    if (!entranceWall) throw new Error(`Restroom ${zone.id} is missing its entrance wall.`);
    const entranceSide = entranceWall.axis === "horizontal"
      ? entranceWall.z < zone.z ? "north" : "south"
      : entranceWall.x < zone.x ? "west" : "east";
    for (const fixture of campusRestroomFixtures(zone, entranceSide === "east" || entranceSide === "west", entranceSide)) {
      addProp(layout, `${zone.id}-starter-${fixture.key}`, fixture.asset, zone.x + fixture.xM, zone.z + fixture.zM, fixture.rotationRad ?? 0, fixture.collision, fixture.elevationM);
    }
  }

  // Keep generated office interiors empty so teams can furnish their rooms
  // themselves. Landscaping and street props are added below, outside zones.

  const roads = formatTemplateRoadways(campusLoopRoads(layout.zones, { width, depth }, compactCampus, compactPlan?.edgeRoadZ));
  layout.roadways = roads;
  appendCampusCivicParkProps(layout, compactCampus, { width, depth });
  appendCampusCivicHangouts(layout);
  appendCampusCityBlocks(layout);

  // Cars are parked on the wide roads with enough room between them to drive through.
  // A seeded shuffle gives variety while keeping the saved layout reproducible.
  const random = seededRandom(input.seed ?? (totalPeople * 31 + peoplePerTeam * 17 + teamCount));
  // Every transporter type once, in a seeded order, before any repeats.
  const vehicleAssets = TRANSPORTERS.map((t) => t.id);
  for (let i = vehicleAssets.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [vehicleAssets[i], vehicleAssets[j]] = [vehicleAssets[j]!, vehicleAssets[i]!]; }
  // Up to twenty-six transporters, two lanes per street in opposite directions. Compact campuses spread them over the cross streets and the
  // perimeter ring; the generic layout keeps its original parking spots.
  const QUARTER = Math.PI / 2;
  const compactVehicleSpots = () => {
    if (!compactPlan) return [];
    // Six on each edge street, four on each team street (fewer where doors line it) and three on each side street.
    // Lane centres sit a quarter of the avenue width either side of its centre line.
    const lane = COMPACT_AVENUE_WIDTH_M / 4;
    const spots: Array<{ x: number; z: number; rotation: number }> = [];
    const reach = width / 2 - 52;
    // Spread along every street: four per cross street at staggered positions (so streets do not line up into a
    // grid), alternating lanes and directions, and three per side street.
    for (const [row, streetZ] of [-compactPlan.edgeRoadZ, -COMPACT_TEAM_ROAD_Z_M, COMPACT_TEAM_ROAD_Z_M, compactPlan.edgeRoadZ].entries()) {
      const edgeRoad = row === 0 || row === 3;
      for (const [slot, fraction] of (edgeRoad ? [-0.9, -0.55, -0.2, 0.15, 0.5, 0.85] : [-0.85, -0.35, 0.15, 0.65]).entries()) {
        const x = (fraction + (edgeRoad ? 0 : (row % 2) * 0.2)) * reach;
        spots.push((row + slot) % 2 === 0 ? { x, z: streetZ - lane, rotation: QUARTER } : { x, z: streetZ + lane, rotation: -QUARTER });
      }
    }
    const sideX = width / 2 - COMPACT_SIDE_VERGE_M - COMPACT_AVENUE_WIDTH_M / 2;
    for (const side of [-1, 1] as const) {
      for (const [slot, fraction] of [-0.7, 0.05, 0.75].entries()) {
        const forward = (slot + (side > 0 ? 1 : 0)) % 2 === 0;
        spots.push({ x: side * sideX + (forward ? -lane : lane), z: compactPlan.edgeRoadZ * fraction, rotation: forward ? 0 : Math.PI });
      }
    }
    return spots;
  };
  const vehicleSpots = compactCampus ? compactVehicleSpots() : [
    { x: -1.3, z: -84, rotation: 0 }, { x: 1.3, z: -22, rotation: 0 },
    { x: -1.3, z: 22, rotation: 0 }, { x: 1.3, z: 84, rotation: 0 },
    { x: -68, z: -50, rotation: Math.PI / 2 }, { x: 68, z: -50, rotation: Math.PI / 2 },
    { x: -68, z: 50, rotation: Math.PI / 2 }, { x: 68, z: 50, rotation: Math.PI / 2 },
  ];
  // Doorways of every room, so a parked car never blocks an entrance.
  const doorPoints = layout.doors.flatMap((door) => {
    const doorWall = layout.walls.find((wall) => wall.id === door.wallId);
    return doorWall ? [doorWall.axis === "horizontal" ? { x: doorWall.x + door.offset, z: doorWall.z } : { x: doorWall.x, z: doorWall.z + door.offset }] : [];
  });
  const nearDoor = (x: number, z: number) => doorPoints.some((point) => Math.abs(point.x - x) < VEHICLE_DOOR_CLEARANCE_M && Math.abs(point.z - z) < VEHICLE_DOOR_CLEARANCE_M);
  const parkedVehicles: Array<{ x: number; z: number }> = [];
  for (let index = 0; index < vehicleSpots.length; index += 1) {
    if (!keepRoadVehicleSpot(index)) continue;
    // Slide a car along its street, alternately ahead and behind, until it is clear of every doorway and still on the map.
    // A street lined with doors (a team row opening onto it) has no such spot; the car then parks on the side street.
    const findSpot = (start: { x: number; z: number; rotation: number }) => {
      const alongX = Math.abs(start.rotation) === Math.PI / 2;
      const limit = (alongX ? width : depth) / 2 - VEHICLE_EDGE_CLEARANCE_M;
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const shift = Math.ceil(attempt / 2) * 3 * (attempt % 2 ? 1 : -1);
        const candidate = alongX ? { ...start, x: start.x + shift } : { ...start, z: start.z + shift };
        if (!nearDoor(candidate.x, candidate.z) && Math.abs(alongX ? candidate.x : candidate.z) <= limit) return candidate;
      }
      return null;
    };
    const start = vehicleSpots[index]!;
    const sideStreetX = width / 2 - (compactPlan ? COMPACT_SIDE_VERGE_M + COMPACT_AVENUE_WIDTH_M / 2 : 8);
    const spot = findSpot(start)
      ?? findSpot({ x: Math.sign(start.x || 1) * sideStreetX, z: start.z * 0.3, rotation: 0 })
      ?? start;
    // Streets lined with doors push their cars onto the side street; skip any that would park on another one.
    if (parkedVehicles.some((other) => Math.hypot(other.x - spot.x, other.z - spot.z) < VEHICLE_MIN_GAP_M)) continue;
    parkedVehicles.push(spot);
    const asset = vehicleAssets[(parkedVehicles.length - 1) % vehicleAssets.length]!;
    const definition = roomPropDefinition(asset);
    if (!definition) continue;
    layout.props.push({ id: `campus-vehicle-${index + 1}`, asset, ...spot, collision: definition.collision, width: definition.width, depth: definition.depth });
  }

  // Add aircraft as ordinary persisted transporter props on new campuses.
  const civic = campusCivicDesign(layout);
  if (civic) for (const [index, pad] of civic.pads.entries()) {
    const asset = ["transport-helicopter", "transport-shuttle", "transport-starfighter", "transport-airplane"][index]!;
    const definition = roomPropDefinition(asset);
    if (!definition) continue;
    if (layout.props.some(prop => Math.abs(prop.x - pad.x) < (prop.width + definition.width) / 2 + 1 && Math.abs(prop.z - pad.z) < (prop.depth + definition.depth) / 2 + 1)) continue;
    layout.props.push({ id: `campus-airfield-aircraft-${index + 1}`, asset, ...pad, rotation: 0, collision: definition.collision, width: definition.width, depth: definition.depth });
  }

  if (civic) for (const [index, spot] of civic.parkingSpots.entries()) {
    const asset = ["car-sedan", "car-taxi", "vehicle-suv", "vehicle-speedster", "transport-scooter", "transport-mini-bus"][index]!;
    const definition = roomPropDefinition(asset);
    if (!definition) continue;
    if (layout.props.some(prop => Math.abs(prop.x - spot.x) < (prop.width + definition.width) / 2 + 0.5 && Math.abs(prop.z - spot.z) < (prop.depth + definition.depth) / 2 + 0.5)) continue;
    layout.props.push({ id: `campus-car-park-${index + 1}`, asset, ...spot, rotation: 0, collision: definition.collision, width: definition.width, depth: definition.depth });
  }

  // Street furniture stays beside the road surface, outside room footprints,
  // and clear of parked cars. Keeping these as ordinary catalog props means
  // their assets remain editable while road slabs/markings stay lightweight.
  const streetLight = roomPropDefinition("vx-street-light-curved-steel");
  const streetBin = roomPropDefinition("vx-flower-bed-mixed-green")
    ?? roomPropDefinition("vx-street-bin-graphite");
  const inFootprint = (x: number, z: number, centerX: number, centerZ: number, footprintWidth: number, footprintDepth: number) => Math.abs(x - centerX) < footprintWidth / 2 && Math.abs(z - centerZ) < footprintDepth / 2;
  const canPlaceStreetProp = (x: number, z: number, definition: NonNullable<typeof streetLight>) => {
    const halfW = definition.width / 2 + 0.7;
    const halfD = definition.depth / 2 + 0.7;
    // Cars are the only props allowed on a road. Keep all street furniture on
    // the sidewalk, including at road intersections.
    if (roads.some((road) => inFootprint(x, z, road.x, road.z, road.width + definition.width + 0.2, road.depth + definition.depth + 0.2))) return false;
    if (layout.zones.some((zone) => Math.abs(x - zone.x) < zone.width / 2 + halfW && Math.abs(z - zone.z) < zone.depth / 2 + halfD)) return false;
    if (layout.props.some((prop) => Math.abs(x - prop.x) < (prop.width + definition.width) / 2 + 0.7 && Math.abs(z - prop.z) < (prop.depth + definition.depth) / 2 + 0.7)) return false;
    if (/^vx-street-(?:lamp|light-(?!traffic))/.test(definition.asset) && layout.props.some(prop =>
      /^vx-street-(?:lamp|light-(?!traffic))/.test(prop.asset) && Math.hypot(x - prop.x, z - prop.z) < 10)) return false;
    return Math.abs(x) + definition.width / 2 <= width / 2 && Math.abs(z) + definition.depth / 2 <= depth / 2;
  };
  if (streetLight) {
    let placedLights = 0;
    // Light every road edge on a regular rhythm rather than only the main
    // avenues, so each roadside slot reads as a finished street.
    for (const road of roads) {
      if (placedLights >= STREET_LIGHT_LIMIT) break;
      for (const point of roadsideVergePoints(road, { spacingM: STREET_LIGHT_SPACING_M, offsetM: STREET_FURNITURE_OFFSET_M })) {
        if (placedLights >= STREET_LIGHT_LIMIT) break;
        if (!canPlaceStreetProp(point.x, point.z, streetLight)) continue;
        addProp(layout, `campus-street-light-${placedLights + 1}`, streetLight.asset, point.x, point.z, point.rotation);
        placedLights += 1;
      }
    }
  }
  // Utility poles: tall park lamp posts stand in for electric poles along the main streets, on the verge opposite the street lights' rhythm.
  const utilityPole = roomPropDefinition(UTILITY_POLE_ASSET);
  if (utilityPole) {
    let placedPoles = 0;
    for (const road of roads.filter((item) => item.kind === "major")) {
      for (const point of roadsideVergePoints(road, { spacingM: UTILITY_POLE_SPACING_M, offsetM: UTILITY_POLE_OFFSET_M, marginM: 14 })) {
        if (placedPoles >= UTILITY_POLE_LIMIT) break;
        if (!canPlaceStreetProp(point.x, point.z, utilityPole)) continue;
        addProp(layout, `campus-utility-pole-${placedPoles + 1}`, utilityPole.asset, point.x, point.z, point.rotation);
        placedPoles += 1;
      }
    }
  }
  // Street trees alternate broadleaf / conifer along each kerb, with a flower bed or bench every few trees.
  const roadsideTrees = ROADSIDE_TREE_ASSETS.map((asset) => roomPropDefinition(asset)).filter((item): item is NonNullable<typeof streetLight> => Boolean(item));
  const roadsideAccents = ROADSIDE_ACCENT_ASSETS.map((asset) => roomPropDefinition(asset)).filter((item): item is NonNullable<typeof streetLight> => Boolean(item));
  if (roadsideTrees.length) {
    let placedTrees = 0;
    let treeCount = 0;
    for (const road of roads.filter((item) => item.kind === "major")) {
      for (const point of roadsideVergePoints(road, { spacingM: ROADSIDE_TREE_SPACING_M, offsetM: ROADSIDE_TREE_OFFSET_M, marginM: 6 })) {
        if (placedTrees >= ROADSIDE_TREE_LIMIT) break;
        // Every fourth slot is a flower bed or bench; the rest alternate between the two tree shapes.
        const accent = roadsideAccents.length && treeCount % 4 === 3 ? roadsideAccents[Math.floor(treeCount / 4) % roadsideAccents.length] : undefined;
        const definition = accent ?? roadsideTrees[treeCount % roadsideTrees.length]!;
        if (!canPlaceStreetProp(point.x, point.z, definition)) continue;
        treeCount += 1;
        placedTrees += 1;
        addProp(layout, `campus-roadside-${accent ? "accent" : "tree"}-${placedTrees}`, definition.asset, point.x, point.z, accent ? point.rotation : 0, definition.collision);
      }
    }
  }
  if (streetBin) {
    let placedBins = 0;
    const roadsideBinSpots = roads
      .filter((item) => item.kind === "major")
      .flatMap((road) => roadsideVergePoints(road, { spacingM: STREET_BIN_SPACING_M, offsetM: STREET_FURNITURE_OFFSET_M, marginM: 8 }));
    for (let index = roadsideBinSpots.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1));
      [roadsideBinSpots[index], roadsideBinSpots[swap]] = [roadsideBinSpots[swap]!, roadsideBinSpots[index]!];
    }
    const desiredBins = Math.max(12, teamCount * 2);
    for (const point of roadsideBinSpots) {
      if (placedBins >= desiredBins) break;
      if (!canPlaceStreetProp(point.x, point.z, streetBin)) continue;
      placedBins += 1;
      addProp(layout, `campus-street-bin-${placedBins}`, streetBin.asset, point.x, point.z);
    }
  }

  // Put traffic signals beside the main avenue intersections, beyond both road
  // edges. They are actual props, while the road surfaces remain lightweight.
  const trafficLight = roomPropDefinition("vx-street-light-traffic-graphite");
  if (trafficLight) {
    let signalIndex = 0;
    const avenues = compactPlan ? [-(width / 2 - 8), width / 2 - 8] : [0];
    const crossStreets = compactPlan ? [-compactPlan.edgeRoadZ, -COMPACT_TEAM_ROAD_Z_M, COMPACT_TEAM_ROAD_Z_M, compactPlan.edgeRoadZ] : [-MEETING_EDGE_ROAD_Z, -50, 50, MEETING_EDGE_ROAD_Z];
    for (const avenueX of avenues) for (const crossZ of crossStreets) for (const sideX of [-1, 1]) for (const sideZ of [-1, 1]) {
      const x = avenueX + sideX * (CENTRAL_ROAD / 2 + trafficLight.width / 2 + 0.7);
      const z = crossZ + sideZ * (CENTRAL_ROAD / 2 + trafficLight.depth / 2 + 0.7);
      if (!canPlaceStreetProp(x, z, trafficLight)) continue;
      signalIndex += 1;
      addProp(layout, `campus-traffic-signal-${signalIndex}`, trafficLight.asset, x, z, sideX > 0 ? Math.PI : 0);
    }
  }

  // Add a few finished buildings only where there is enough clear outdoor
  // space. The placement helper reserves their full rotated footprints before
  // landscaping candidates are generated.
  const civicParkDepthM = compactCampus ? 56 : 92;
  layout.props.push(...placeCampusFinishedBuildings(layout, random, [
    ...(compactPlan ? compactCivicLotReservations(width) : [{ x: 0, z: 0, width, depth: civicParkDepthM }]),
  ]));

  // Keep the middle of open spaces walkable: fill to 8% coverage with
  // landscaping candidates beside road edges only. Rooms and roadways are
  // excluded from the denominator, and model footprints cannot overlap them.
  const landscapingAssets = [
    "vx-flower-bed-mixed-green", // Flower bed
    "vx-tree-round-lime", // Broadleaf tree
    "vx-tree-tall-green", // Conifer tree
    "vx-picnic-table-classic-oak", // Shrub
    "vx-tree-round-green",
    "vx-tree-bush-green",
    // New nature packs: vary the street canopy, flowering shrubs and rock beds.
    "vx-tree-round-green",
    "vx-tree-tall-lime",
    "vx-tree-round-autumn",
    "vx-tree-pine-green",
    "vx-tree-bush-lime",
    "vx-tree-bush-autumn",
    "vx-tree-tall-green",
    "vx-tree-pine-lime",
    "vx-flower-bed-tulips-green",
    "vx-flower-bed-mixed-lime",
    "vx-flower-bed-mixed-autumn",
    "vx-tree-bush-green",
    "vx-tree-bush-autumn",
  ].map((asset) => roomPropDefinition(asset)).filter((item): item is (typeof ROOM_PROP_CATALOG)[number] => Boolean(item));
  const flowerBedAsset = "vx-flower-bed-mixed-green";
  const landscapeFamilies = [
    landscapingAssets.filter((item) => /tree|conifer/i.test(item.asset)),
    landscapingAssets.filter((item) => /shrub|bush|flower|plant/i.test(item.asset) && item.asset !== flowerBedAsset),
    landscapingAssets.filter((item) => /rock/i.test(item.asset)),
  ].filter((family) => family.length > 0);
  if (landscapingAssets.length) {
    const cellSize = 1;
    const columns = Math.ceil(width / cellSize);
    const rows = Math.ceil(depth / cellSize);
    const cellKey = (column: number, row: number) => row * columns + column;
    const outdoorCells = new Set<number>();
    const occupiedOutdoorCells = new Set<number>();
    const cellPosition = (column: number, row: number) => ({ x: -width / 2 + (column + 0.5) * cellSize, z: -depth / 2 + (row + 0.5) * cellSize });
    for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) {
      const point = cellPosition(column, row);
      if (layout.zones.some((zone) => inFootprint(point.x, point.z, zone.x, zone.z, zone.width, zone.depth))) continue;
      if (roads.some((road) => inFootprint(point.x, point.z, road.x, road.z, road.width, road.depth))) continue;
      outdoorCells.add(cellKey(column, row));
    }
    const occupyPropFootprint = (x: number, z: number, propWidth: number, propDepth: number) => {
      for (const key of outdoorCells) {
        const row = Math.floor(key / columns);
        const column = key - row * columns;
        const point = cellPosition(column, row);
        if (inFootprint(point.x, point.z, x, z, propWidth, propDepth)) occupiedOutdoorCells.add(key);
      }
    };
    for (const prop of layout.props) {
      const rotated = Math.abs(Math.sin(prop.rotation)) > 0.5;
      occupyPropFootprint(prop.x, prop.z, rotated ? prop.depth : prop.width, rotated ? prop.width : prop.depth);
    }
    const targetArea = Math.ceil(outdoorCells.size * OUTDOOR_FLOOR_COVERAGE);
    const landscapingCandidates: Array<{ column: number; row: number }> = [];
    const ROAD_EDGE_LANDSCAPING_BAND_M = 7;
    for (const key of outdoorCells) {
      const row = Math.floor(key / columns);
      const column = key - row * columns;
      const point = cellPosition(column, row);
      // The civic garden has a deliberate planting plan; keep generic
      // roadside infill out of its lawns, approaches and waterfront.
      if (Math.abs(point.z) < civicParkDepthM / 2) continue;
      const besideRoad = roads.some((road) => {
        const edgeX = Math.max(0, Math.abs(point.x - road.x) - road.width / 2);
        const edgeZ = Math.max(0, Math.abs(point.z - road.z) - road.depth / 2);
        return Math.hypot(edgeX, edgeZ) <= ROAD_EDGE_LANDSCAPING_BAND_M;
      });
      if (besideRoad) landscapingCandidates.push({ column, row });
    }
    for (let index = landscapingCandidates.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1));
      [landscapingCandidates[index], landscapingCandidates[swap]] = [landscapingCandidates[swap]!, landscapingCandidates[index]!];
    }
    let landscapingIndex = 0;
    let previousLandscapeAsset = "";
    const fitsLandscaping = (definition: (typeof landscapingAssets)[number], anchor: { x: number; z: number }, rotated: boolean) => {
      const footprintWidth = rotated ? definition.depth : definition.width;
      const footprintDepth = rotated ? definition.width : definition.depth;
      // Candidates sit at cell centers. An even-sided footprint centered on a
      // cell center straddles cell boundaries and covers no full row of cell
      // centers, so it is nudged half a cell to stay grid aligned.
      const point = {
        x: anchor.x + (footprintWidth % 2 === 0 ? cellSize / 2 : 0),
        z: anchor.z + (footprintDepth % 2 === 0 ? cellSize / 2 : 0),
      };
      if (point.x - footprintWidth / 2 < -width / 2 || point.x + footprintWidth / 2 > width / 2 || point.z - footprintDepth / 2 < -depth / 2 || point.z + footprintDepth / 2 > depth / 2) return undefined;
      const candidateCells: number[] = [];
      let valid = true;
      const minColumn = Math.max(0, Math.floor((point.x - footprintWidth / 2 + width / 2) / cellSize));
      const maxColumn = Math.min(columns, Math.ceil((point.x + footprintWidth / 2 + width / 2) / cellSize));
      const minRow = Math.max(0, Math.floor((point.z - footprintDepth / 2 + depth / 2) / cellSize));
      const maxRow = Math.min(rows, Math.ceil((point.z + footprintDepth / 2 + depth / 2) / cellSize));
      for (let row = minRow; row < maxRow && valid; row += 1) for (let column = minColumn; column < maxColumn; column += 1) {
        const cell = cellPosition(column, row);
        if (!inFootprint(cell.x, cell.z, point.x, point.z, footprintWidth, footprintDepth)) continue;
        const key = cellKey(column, row);
        if (!outdoorCells.has(key) || occupiedOutdoorCells.has(key)) { valid = false; break; }
        candidateCells.push(key);
      }
      if (!valid || candidateCells.length < Math.floor(definition.width * definition.depth)) return undefined;
      const overlapsRoadOrZone = [...roads, ...layout.zones.map((zone) => ({ x: zone.x, z: zone.z, width: zone.width, depth: zone.depth }))]
        .some((area) => inFootprint(point.x, point.z, area.x, area.z, area.width + footprintWidth + 0.1, area.depth + footprintDepth + 0.1));
      if (overlapsRoadOrZone) return undefined;
      const overlapsProp = layout.props.some((prop) => {
        const propRotated = Math.abs(Math.sin(prop.rotation)) > 0.5;
        const propWidth = propRotated ? prop.depth : prop.width;
        const propDepth = propRotated ? prop.width : prop.depth;
        // Finished buildings need a planted verge, not greenery pressed
        // against their walls, so they reserve a clearance band.
        const clearance = prop.id.startsWith("campus-finished-building-") ? FINISHED_BUILDING_PLANTING_CLEARANCE_M : 0;
        return Math.abs(point.x - prop.x) < (footprintWidth + propWidth) / 2 + clearance && Math.abs(point.z - prop.z) < (footprintDepth + propDepth) / 2 + clearance;
      });
      return overlapsProp ? undefined : { cells: candidateCells, point };
    };
    for (const candidate of landscapingCandidates) {
      // Voxel greenery is compact, so the planted area alone could exceed the prop limit on the largest campuses.
      if (occupiedOutdoorCells.size >= targetArea || landscapingIndex >= MAX_ROADSIDE_LANDSCAPING_PROPS || layout.props.length >= MAX_OFFICE_PROPS) break;
      const point = cellPosition(candidate.column, candidate.row);
      // Keep compatible families together in 12 m patches: tree canopy,
      // understory, and rock accents each form their own small landscape
      // group. Walk the family from a rotating start so every pack appears,
      // and fall back to its smaller members when a spot is tight.
      const patchIndex = Math.floor(candidate.row / 12) + Math.floor(candidate.column / 12);
      const family = landscapeFamilies[patchIndex % landscapeFamilies.length]!;
      const flowerBed = landscapingIndex > 0 && landscapingIndex % 12 === 0
        ? landscapingAssets.find((item) => item.asset === flowerBedAsset)
        : undefined;
      const choices = flowerBed ? [flowerBed] : family;
      const start = (patchIndex + landscapingIndex) % choices.length;
      const ordered = choices.map((_, offset) => choices[(start + offset) % choices.length]!);
      const preferred = ordered.filter((item) => item.asset !== previousLandscapeAsset);
      const rotated = random() > 0.5;
      let planted = false;
      for (const definition of preferred.length ? preferred : ordered) {
        const fit = fitsLandscaping(definition, point, rotated);
        if (!fit) continue;
        landscapingIndex += 1;
        previousLandscapeAsset = definition.asset;
        addProp(layout, `campus-landscape-${landscapingIndex}`, definition.asset, fit.point.x, fit.point.z, rotated ? Math.PI / 2 : 0);
        for (const key of fit.cells) occupiedOutdoorCells.add(key);
        planted = true;
        break;
      }
      if (!planted) continue;
    }
  }

  if (layout.props.length > MAX_OFFICE_PROPS) throw new Error(`This layout needs ${layout.props.length.toLocaleString()} environment props. The current limit is ${MAX_OFFICE_PROPS.toLocaleString()}.`);
  return { layout, dimensions: { width, depth }, privateRoomCount: peoplePerTeam * teamCount, teamCount };
}
