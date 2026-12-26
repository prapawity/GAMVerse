import type { DoorColour } from "../scenes.js";
import type { HouseLook } from "../designTypes.js";
import type { MapPen } from "../mapPen.js";
import { PAVING } from "../outdoors/groundWork.js";
import type { FrontDoor } from "../outdoors/wayside.js";
import { RoomPen } from "../roomPen.js";
import type { SeededPick } from "../seededPick.js";
import { laneEdge } from "../sharedBuildings.js";
import type { VillageLot } from "../villageMeasures.js";
import { TEN_TEAM_PEOPLE } from "./definition.js";

const DOOR_WIDTH_M = 2;
const ENTRY_PATH_WIDTH_M = 2.4;
const TABLE_CENTRES_Z_M = [4, 9] as const;
const FIRST_CHAIR_Z_M = 2.5;
const CHAIR_STEP_M = 1.25;
const CHAIR_FROM_TABLE_M = 1.55;
const WALL_HALF_M = 0.1;
const MAT_FROM_DOOR_M = 0.6;
const SIGN_ASIDE_M = 1.7;
const SIGN_OUTSIDE_M = 0.65;
const CABINET_ALONG_WALL_M = 1.5;
const CLOCK_ALONG_WALL_M = 2.7;

type MeetingRoomOrder = {
  lot: VillageLot;
  teamId: string;
  name: string;
  look: Pick<HouseLook, "colour" | "shell">;
  furniture: { table: string; chair: string; cabinet: string; clock: string; door: DoorColour };
};

/** A real, enclosed meeting room with its own public entrance and fourteen individually usable chairs. */
export function drawTeamMeeting(map: MapPen, pick: SeededPick, { lot, teamId, name, look, furniture }: MeetingRoomOrder): FrontDoor {
  const id = `${teamId}-table`,
    room = new RoomPen(map, id, lot.area, pick),
    doorX = room.width / 2;
  room.build({ ...look.shell, doors: [{ side: "south", at: doorX, width: DOOR_WIDTH_M, kind: "door" }] });
  for (const z of TABLE_CENTRES_Z_M) room.put(furniture.table, doorX, z, 1);
  for (let seat = 0; seat < TEN_TEAM_PEOPLE / 2; seat += 1) {
    const z = FIRST_CHAIR_Z_M + seat * CHAIR_STEP_M;
    room.put(furniture.chair, doorX - CHAIR_FROM_TABLE_M, z, 1);
    room.put(furniture.chair, doorX + CHAIR_FROM_TABLE_M, z, 3);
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
