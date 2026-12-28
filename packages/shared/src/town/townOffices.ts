import { MapPen, type Area, type WallLook } from "../village/mapPen.js";
import { RoomPen } from "../village/roomPen.js";
import type { SeededPick } from "../village/seededPick.js";
import type { VillageLanguage } from "../village/roomNames.js";
import { drawTeamReception } from "../village/teamReception.js";

export const TOWN_ROOM_SIZE_M = 5;
export const TOWN_ROOM_PITCH_M = 5.2;
export const TOWN_CORRIDOR_WIDTH_M = 3.2;
export const TOWN_OFFICE_DEPTH_M = 13.8;
const WALL_HEIGHT_M = 3, ROOM_DOOR_WIDTH_M = 1.6;
const COLOURS = ["#83aeb9", "#b9a26e", "#8da5ad", "#789aa8"] as const;
const SEATS_PER_TABLE = 8;
export const townSharedBayWidthM = (people: number) => Math.max(2, Math.ceil(people / SEATS_PER_TABLE)) * TOWN_ROOM_PITCH_M;
export const townOfficeWidthM = (people: number) => Math.ceil(people / 2) * TOWN_ROOM_PITCH_M + townSharedBayWidthM(people);

/** One office building, with shared partitions and a passage that opens onto both streets. */
export function drawTownOffices(map: MapPen, pick: SeededPick, area: Area, team: number, people: number, name: string, language: VillageLanguage): void {
  const id = `town-team-${team}`, columns = Math.ceil(people / 2), sharedWidthM = townSharedBayWidthM(people), width = townOfficeWidthM(people), officeX = area.x - sharedWidthM / 2;
  const inside: WallLook = ["plaster", "#f4eee5"], outside: WallLook = ["concrete", COLOURS[(team - 1) % COLOURS.length]!];
  map.floor(`${id}-floor`, { ...area, width: width + 0.2, depth: TOWN_OFFICE_DEPTH_M }, ["slabs", "#d6d1c6"]);
  const wall = (suffix: string, axis: "horizontal" | "vertical", x: number, z: number, length: number, outer = false) => {
    const wallId = `${id}-wall-${suffix}`;
    map.wall(wallId, axis, x, z, length, outer ? outside : inside, inside, WALL_HEIGHT_M);
    return wallId;
  };
  for (const side of [-1, 1]) {
    wall(`outer-${side}`, "horizontal", area.x, area.z + side * (TOWN_OFFICE_DEPTH_M / 2 - 0.1), width + 0.2, true);
    const corridorWall = wall(`corridor-${side}`, "horizontal", area.x, area.z + side * TOWN_CORRIDOR_WIDTH_M / 2, width + 0.2);
    for (let column = 0; column < columns; column += 1) {
      const local = (side < 0 ? 0 : columns) + column;
      const x = officeX + (column - (columns - 1) / 2) * TOWN_ROOM_PITCH_M;
      if (column > 0 && side < 0) {
        const partition = wall(`partition-${column}`, "vertical", x - TOWN_ROOM_PITCH_M / 2, area.z, TOWN_OFFICE_DEPTH_M);
        map.door(`${id}-passage-${column}`, partition, 0, TOWN_CORRIDOR_WIDTH_M);
      }
      // An unoccupied bay in an odd team stays a communal break room.
      if (local < people) map.door(`${id}-door-${local + 1}`, corridorWall, x - area.x, ROOM_DOOR_WIDTH_M, "door");
      const roomId = `${id}-office-${local + 1}`, roomArea = { x, z: area.z + side * 4.2, width: TOWN_ROOM_SIZE_M, depth: TOWN_ROOM_SIZE_M };
      const room = new RoomPen(map, roomId, roomArea, pick);
      map.floor(`${roomId}-floor`, roomArea, ["parquet", pick.from(["#b4a28d", "#c5ac8e", "#b7b1a1"])]);
      if (local < people) {
        room.zone(roomId, `${name} ${language === "th" ? "ห้อง" : "Office"} ${local + 1}`.slice(0, 32), "private", outside[1]!);
        room.against(side < 0 ? "north" : "south", "gv-desk-coder-birch", 1.35);
        room.put("gv-chair-office-cream", 1.35, side < 0 ? 1.6 : 3.4, side < 0 ? 2 : 0);
        room.put("gv-fern-clay", 4.3, 0.65);
        room.against("east", "gv-bookshelf-narrow-1-birch", 3.7);
      }
    }
  }
  const bayX = area.x + width / 2 - sharedWidthM / 2;
  const separator = wall("shared", "vertical", bayX - sharedWidthM / 2, area.z, TOWN_OFFICE_DEPTH_M);
  map.door(`${id}-shared-passage`, separator, 0, TOWN_CORRIDOR_WIDTH_M);
  for (const side of [-1, 1]) {
    const sharedId = `${id}-${side < 0 ? "meeting" : "lounge"}`;
    const room = new RoomPen(map, sharedId, { x: bayX, z: area.z + side * 4.2, width: sharedWidthM - 0.2, depth: 5 }, pick);
    room.zone(sharedId, `${name} ${language === "th" ? (side < 0 ? "ประชุม" : "ทำงานร่วมกัน") : (side < 0 ? "meeting" : "workspace")}`.slice(0, 32), side < 0 ? "meeting" : "place", side < 0 ? "#78a5b4" : "#d3b77a");
    map.door(`${sharedId}-door`, `${id}-wall-corridor-${side}`, bayX - area.x, 1.6, side < 0 ? "door" : "opening");
    if (side < 0) {
      map.floor(`${sharedId}-floor`, room.area, ["carpet", "#568a96"]);
      for (let table = 0; table < sharedWidthM / TOWN_ROOM_PITCH_M; table += 1) room.put("gv-table-meeting-6-white", 2.6 + table * 5, 2.2);
      for (let seat = 0; seat < people; seat += 1) {
        const group = Math.floor(seat / 8), local = seat % 8;
        room.put("gv-chair-office-cream", 1.1 + group * 5 + (local % 4), local < 4 ? 0.9 : 3.5, local < 4 ? 0 : 2);
      }
    } else {
      drawTeamReception(room);
    }
  }
  for (const side of [-1, 1]) {
    const endWall = wall(`end-${side}`, "vertical", area.x + side * width / 2, area.z, TOWN_OFFICE_DEPTH_M, true);
    map.door(`${id}-entrance-${side}`, endWall, 0, TOWN_CORRIDOR_WIDTH_M, "opening");
  }
}
