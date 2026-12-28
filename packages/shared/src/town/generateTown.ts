import { addMountStops, MAX_MOUNT_STOPS } from "../mountStops.js";
import type { RoomLayoutRoadway } from "../roomLayout.js";
import { formatTemplateRoadways } from "../templateRoadwayFormat.js";
import { MapPen } from "../village/mapPen.js";
import { seededPick } from "../village/seededPick.js";
import { RoomPen } from "../village/roomPen.js";
import type { GeneratedVillage, VillageInputs } from "../village/generateVillage.js";
import { TOWN_OFFICE_DEPTH_M, townOfficeWidthM, drawTownOffices } from "./townOffices.js";
import { MAX_TEAM_PEOPLE } from "../village/villageMeasures.js";

import { drawTownDistricts } from "./townDistricts.js";
import { mostProps, thinDecoration } from "../village/villageLimits.js";
import { furnishTown } from "./townFurnishing.js";

export { TOWN_ROOM_SIZE_M } from "./townOffices.js";
/** Keeps generated rooms, shared walls and their floors within the persisted map limits. */
export const TOWN_MAX_PEOPLE = 1000;
const MAX_TEAM_COUNT = 250;
export const townTeamLimit = (people: number): number => Math.min(MAX_TEAM_COUNT, Math.floor((1500 - 10 - people) / 2));
const STREET_WIDTH_M = 8, ROW_PITCH_M = 28, PLAZA_HALF_M = 22, MAP_MARGIN_M = 12;
export type TownInputs = Omit<VillageInputs, "variant"> & { totalPeople?: number };

/** A walkable city of individual offices, connected by streets and a central public square. */
export function generateTown({ teamCount, peoplePerTeam, totalPeople = teamCount * peoplePerTeam, teamNames = [], seed = 7, language = "en" }: TownInputs): GeneratedVillage {
  if (!Number.isInteger(teamCount) || teamCount < 1 || teamCount > townTeamLimit(totalPeople) || !Number.isInteger(peoplePerTeam) || peoplePerTeam < 1 || peoplePerTeam > MAX_TEAM_PEOPLE || !Number.isInteger(totalPeople) || totalPeople < teamCount || totalPeople > TOWN_MAX_PEOPLE || totalPeople > teamCount * peoplePerTeam) throw new RangeError("Town supports 1–1000 people, with 1–30 people per team and up to 250 teams.");
  const map = new MapPen(), pick = seededPick(seed), columns = teamCount <= 4 ? Math.ceil(teamCount / 2) : Math.ceil(Math.sqrt(teamCount)), rows = Math.ceil(teamCount / columns);
  const civicDepth = Math.max(32, Math.ceil(totalPeople / 20) * 1.15 + 16), civicHalf = Math.max(45, civicDepth / 2 + 14);
  const blockWidth = townOfficeWidthM(peoplePerTeam), columnPitch = blockWidth + STREET_WIDTH_M;
  const width = Math.max(140, columns * columnPitch + MAP_MARGIN_M * 2), depth = Math.max(100, rows * ROW_PITCH_M + civicHalf * 2 + MAP_MARGIN_M * 2 + 20);
  const roadways: RoomLayoutRoadway[] = [];
  let stripeCount = 0;
  const road = (id: string, x: number, z: number, roadWidth: number, roadDepth: number) => {
    roadways.push({ id, x, z, width: roadWidth, depth: roadDepth, kind: "small" });
    map.floor(`ground-${id}-sidewalk`, { x, z, width: roadWidth + 2, depth: roadDepth + 2 }, ["slabs", "#d3d4cf"]);
    map.floor(`ground-${id}`, { x, z, width: roadWidth, depth: roadDepth }, ["concrete", "#414b55"]);
    const horizontal = roadWidth > roadDepth, length = horizontal ? roadWidth : roadDepth;
    for (let along = -length / 2 + 4; along < length / 2 - 3 && stripeCount < 60; along += 10) {
      map.floor(`town-lane-stripe-${stripeCount++}`, { x: x + (horizontal ? along : 0), z: z + (horizontal ? 0 : along), width: horizontal ? 3 : 0.25, depth: horizontal ? 0.25 : 3 }, ["concrete", "#e4d49d"]);
    }
  };
  const edge = width / 2 - 8;
  road("town-ring-west", -edge, 0, STREET_WIDTH_M, depth - 16);
  road("town-ring-east", edge, 0, STREET_WIDTH_M, depth - 16);
  for (const side of [-1, 1]) {
    const endZ = side * (depth / 2 - 8), innerZ = side * (civicHalf - 8);
    road(`town-ring-${side}`, 0, endZ, width - 16, STREET_WIDTH_M);
    road(`town-civic-${side}`, 0, innerZ, width - 16, STREET_WIDTH_M);
    for (let stripe = 0; stripe < 7; stripe += 1) map.floor(`town-civic-crossing-${side}-${stripe}`, { x: -3 + stripe, z: innerZ, width: 0.5, depth: STREET_WIDTH_M }, ["concrete", "#eee9d9"]);
    for (let column = 0; column <= columns; column += 1) road(`town-street-${side}-${column}`, (column - columns / 2) * columnPitch, (endZ + innerZ) / 2, STREET_WIDTH_M, Math.abs(endZ - innerZ));
  }
  for (let row = 0; row < rows; row += 1) {
    const rawZ = (row - (rows - 1) / 2) * ROW_PITCH_M, z = rawZ + (rawZ <= 0 ? -civicHalf - 10 : civicHalf + 10);
    road(`town-cross-${row}`, 0, z + TOWN_OFFICE_DEPTH_M / 2 + STREET_WIDTH_M / 2 + 1, width - MAP_MARGIN_M, STREET_WIDTH_M);
    if (columns <= 2 && columns * columnPitch < width - 60) for (const side of [-1, 1]) {
      const px = side * (width / 2 - 21);
      map.floor(`town-parking-${row}-${side}`, { x: px, z, width: 16, depth: 17 }, ["concrete", "#56616b"]);
      for (let bay = 0; bay < 5; bay += 1) map.floor(`town-parking-line-${row}-${side}-${bay}`, { x: px - 6 + bay * 3, z: z - 4, width: 0.25, depth: 7 }, ["concrete", "#e5dfcc"]);
      map.prop("gv-street-lamp-black", px, z + 7);
      map.prop("gv-tree-maple-red", px - 6, z + 7);
      map.prop("gv-bench-park-honey", px + 5, z + 7);
    }
    for (let column = 0; column < columns; column += 1) {
      const index = row * columns + column;
      if (index >= teamCount) continue;
      const people = Math.floor(totalPeople / teamCount) + (index < totalPeople % teamCount ? 1 : 0), x = (column - (columns - 1) / 2) * columnPitch;
      const name = teamNames[index]?.trim() || `${language === "th" ? "ทีม" : "Team"} ${index + 1}`;
      drawTownOffices(map, pick, { x, z, width: blockWidth, depth: TOWN_OFFICE_DEPTH_M }, index + 1, people, name, language);
      // The front court keeps the office entrances clear and gives every block a city facade.
      map.floor(`town-team-${index + 1}-court`, { x, z: z - 9, width: blockWidth, depth: 3.8 }, ["slabs", "#d6cabc"]);
      map.prop("gv-street-lamp-black", x - blockWidth / 2 + 0.8, z - 8.8);
      map.prop("gv-planter-square-topiary-navy", x + blockWidth / 2 - 0.8, z - 8.8);
    }
  }
  map.floor("town-square-floor", { x: 0, z: 0, width: 28, depth: 24 }, ["cobbles", "#d7c7b3"]);
  map.zone("town-square", language === "th" ? "ลานกลางเมือง" : "Town square", "place", { x: 0, z: 0, width: 28, depth: 24 }, "#c9a97e");
  for (const side of [-1, 1]) {
    map.prop("gv-bench-park-honey", side * 8, -8);
    map.prop("gv-tree-maple-red", side * 11, 8);
    map.prop("gv-street-lamp-black", side * 11, -9);
  }
  map.prop("gv-notice-board-honey", 0, -9);
  map.prop("gv-cart-coffee-coral", 7, 8);
  for (const side of [-1, 1]) for (const x of [-9, 9]) {
    map.prop("gv-street-lamp-black", x, side * (civicHalf - 1));
    map.prop("gv-planter-square-topiary-navy", x, side * (civicHalf + 3));
  }
  const meeting = new RoomPen(map, "town-meeting", { x: 0, z: 22, width: 18, depth: 18 }, pick);
  meeting.build({ floor: ["terrazzo"], wall: ["plaster", "#eee7db"], outside: ["brick", "#aebfc8"], doors: [{ side: "west", at: 9, kind: "door" }] });
  meeting.zone("town-meeting", language === "th" ? "ห้องประชุมใหญ่" : "Large meeting room", "meeting", "#aebfc8");
  for (const x of [4.5, 13.5]) for (const z of [4.5, 13.5]) meeting.put("gv-table-meeting-6-white", x, z);
  for (const x of [4.5, 13.5]) for (const z of [4.5, 13.5]) for (let seat = 0; seat < 3; seat += 1) {
    meeting.put("gv-chair-office-cream", x - 1.1 + seat * 1.1, z - 1.3, 0);
    meeting.put("gv-chair-office-cream", x - 1.1 + seat * 1.1, z + 1.3, 2);
  }
  const restroom = new RoomPen(map, "town-restroom", { x: 0, z: -24, width: 8, depth: 10 }, pick);
  restroom.build({ floor: ["tiles"], wall: ["tile"], outside: ["brick", "#bfc5b8"], doors: [{ side: "east", at: 5, kind: "door" }] });
  restroom.zone("town-restroom", language === "th" ? "ห้องน้ำ" : "Restroom", "restroom", "#bfc5b8");
  restroom.against("north", "gv-toilet-white", 2);
  restroom.against("north", "gv-toilet-white", 6);
  drawTownDistricts(map, pick, totalPeople, language);
  furnishTown(map, totalPeople);
  thinDecoration(map, mostProps(true) - MAX_MOUNT_STOPS);
  const layout = map.layout({ width, depth }, ["slabs", "#c3cbc6"], { x: 0, z: 0 });
  layout.roadways = formatTemplateRoadways(roadways);
  addMountStops(layout, seed, teamCount);
  return { layout, issues: map.issues, leftOut: map.leftOut };
}
