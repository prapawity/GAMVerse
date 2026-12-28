import type { DoorColour } from "../scenes.js";
import type { HouseLook } from "../designTypes.js";
import type { MapPen } from "../mapPen.js";
import { PAVING } from "../outdoors/groundWork.js";
import type { FrontDoor } from "../outdoors/wayside.js";
import { RoomPen } from "../roomPen.js";
import type { SeededPick } from "../seededPick.js";
import { laneEdge } from "../sharedBuildings.js";
import type { VillageLot } from "../villageMeasures.js";

const DOOR_WIDTH_M = 2;
const ENTRY_PATH_WIDTH_M = 2.4;
const FIRST_TABLE_Z_M = 4;
const TABLE_LENGTH_M = 5;
const SEATS_PER_SIDE = 4;
const ENTRANCE_CLEARANCE_M = 2.5;
const FIRST_CHAIR_Z_M = 2.5;
const CHAIR_STEP_M = TABLE_LENGTH_M / SEATS_PER_SIDE;
const CHAIR_FROM_TABLE_M = 1.55;
const WALL_HALF_M = 0.1;
const MAT_FROM_DOOR_M = 0.6;
const SIGN_ASIDE_M = 1.7;
const SIGN_OUTSIDE_M = 0.65;
const CABINET_ALONG_WALL_M = 1.5;
const CLOCK_ALONG_WALL_M = 2.7;

/** Join five-metre table sections, keeping both side aisles and the landing by the door clear. */
const tableCount = (people: number) => Math.ceil(people / (2 * SEATS_PER_SIDE));
export const teamMeetingDepthM = (people: number) =>
  FIRST_TABLE_Z_M + (tableCount(people) - 0.5) * TABLE_LENGTH_M + ENTRANCE_CLEARANCE_M;

type MeetingRoomOrder = {
  people: number;
  lot: VillageLot;
  teamId: string;
  name: string;
  look: Pick<HouseLook, "colour" | "shell">;
  furniture: { table: string; chair: string; cabinet: string; clock: string; door: DoorColour };
};

/** One enclosed meeting room and its own public entrance. */
export function drawTeamMeeting(map: MapPen, pick: SeededPick, { lot, people, teamId, name, look, furniture }: MeetingRoomOrder): FrontDoor {
  const id = `${teamId}-table`,
    room = new RoomPen(map, id, lot.area, pick),
    doorX = room.width / 2;
  room.build({ ...look.shell, doors: [{ side: "south", at: doorX, width: DOOR_WIDTH_M, kind: "door" }] });
  for (let section = 0; section < tableCount(people); section += 1)
    room.put(furniture.table, doorX, FIRST_TABLE_Z_M + section * TABLE_LENGTH_M, 1);
  for (let seat = 0; seat < people; seat += 2) {
    const z = FIRST_CHAIR_Z_M + seat / 2 * CHAIR_STEP_M;
    room.put(furniture.chair, doorX - CHAIR_FROM_TABLE_M, z, 1);
    if (seat + 1 < people) room.put(furniture.chair, doorX + CHAIR_FROM_TABLE_M, z, 3);
  }
  room.hang("gv-wall-tv-chart", doorX);
  room.on(room.against("west", furniture.cabinet, CABINET_ALONG_WALL_M), "gv-bonsai-teal", 0, 0, 1);
  room.hang(furniture.clock, CLOCK_ALONG_WALL_M, "east");
  room.put(`gv-doormat-plain-${furniture.door}`, doorX, room.depth - MAT_FROM_DOOR_M);
  room.put(`gv-door-sign-table-${furniture.door}`, doorX + SIGN_ASIDE_M, room.depth + SIGN_OUTSIDE_M);
  room.zone(id, name, "meeting", look.colour);
  const from = lot.area.z + lot.area.depth / 2 + WALL_HALF_M,
    to = laneEdge(lot.laneZ);
  map.floor(`${id}-entry`, { x: lot.area.x, z: (from + to) / 2, width: ENTRY_PATH_WIDTH_M, depth: to - from }, PAVING);
  return { x: lot.area.x, laneZ: lot.laneZ, lot: lot.area, team: true };
}
