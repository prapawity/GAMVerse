import type { MapPen } from "./mapPen.js";
import type { FrontDoor } from "./outdoors/wayside.js";
import type { VillageLot } from "./villageMeasures.js";
import type { VillageLanguage } from "./roomNames.js";
import type { SeededPick } from "./seededPick.js";
import { RoomPen } from "./roomPen.js";
import { PLAY_CORNER } from "./grounds/playCorner.js";
import { ROSE_GARDEN } from "./grounds/roseGarden.js";
import { HALL } from "./places/hall.js";
import { MEETING_LARGE } from "./places/meetingLarge.js";
import { PAVING } from "./outdoors/groundWork.js";
import { laneEdge } from "./sharedBuildings.js";

const SEAT_PITCH_M = 1.15, ROW_PITCH_M = 1.35, AISLE_M = 2.4;
const columnsFor = (people: number) => Math.min(40, Math.max(8, Math.ceil(Math.sqrt(people * 1.6) / 2) * 2));
const places = [
  ["village-hall", "Village hall", "ศาลากลาง", "#bd603e"],
  ["village-meeting", "Large meeting room", "ห้องประชุมใหญ่", "#508fa9"],
  ["village-sports", "Sports court", "สนามกีฬา", "#c9653f"],
  ["village-park", "Village park", "สวนสาธารณะ", "#7ca968"],
] as const;

/** Fit real rows to the headcount, reserving the stage and a clear rear entrance. */
export function civicSizes(people: number) {
  const columns = columnsFor(people);
  return [
    { width: columns * SEAT_PITCH_M + AISLE_M + 4, depth: 6 + Math.ceil(people / columns) * ROW_PITCH_M },
    { width: 15, depth: 13 },
    { width: 21, depth: 18 },
    { width: 15, depth: 13 },
  ];
}

function auditorium(room: RoomPen, people: number) {
  const mid = room.width / 2, columns = columnsFor(people);
  room.rug(["carpet", "#af4639"], mid, room.depth / 2, AISLE_M, room.depth);
  room.rug(["deck", "#a9683a"], mid, 1.65, 12, 3.2);
  for (const side of [-1, 1]) {
    room.against("north", "gv-stage-curtain-red", mid + side * 4);
    room.put("gv-speaker-tower-black", mid + side * 5.4, 1.9);
    room.put("gv-peace-lily-navy", mid + side * 4.2, 2.1);
    room.hang("gv-window-arched-white", 4.8, side < 0 ? "west" : "east");
  }
  room.hang("gv-projector-screen-white", mid);
  room.put("gv-lectern-walnut", mid + 2, 2);
  room.put("gv-microphone-stand", mid, 2);
  for (let i = 0; i < people; i++) {
    const x = mid + (i % 2 ? 1 : -1) * (AISLE_M / 2 + (Math.floor((i % columns) / 2) + 0.5) * SEAT_PITCH_M);
    room.put("gv-chair-office-cream", x, 4.5 + Math.floor(i / columns) * ROW_PITCH_M, 2);
  }
}

function conference(room: RoomPen) {
  room.hang("gv-projector-screen-white", room.width / 2);
  for (const x of [3.7, 11.3]) {
    room.against("north", "gv-planter-long-mixed-walnut", x);
    for (const z of [3.5, 9.2]) {
      room.rug(["carpet", "#568a96"], x, z, 5.5, 4.6);
      room.put("gv-table-meeting-6-white", x, z);
      for (const dx of [-1.1, 0, 1.1]) {
        room.put("gv-chair-office-cream", x + dx, z - 1.3);
        room.put("gv-chair-office-cream", x + dx, z + 1.3, 2);
      }
    }
  }
}

export function drawResidentialCivic(map: MapPen, pick: SeededPick, lot: VillageLot, index: number, language: VillageLanguage, people: number): FrontDoor[] {
  const [id, en, th, colour] = places[index]!, area = lot.area;
  const room = new RoomPen(map, id, area, pick), mid = area.width / 2;
  if (index < 2) {
    const design = index === 0 ? HALL : MEETING_LARGE;
    room.build({ ...design.looks[0]!, doors: [{ side: "south", at: mid, width: AISLE_M, kind: "door" }] });
    if (index === 0) auditorium(room, people);
    else conference(room);
    const start = area.z + area.depth / 2 + 0.2, length = laneEdge(lot.laneZ) - start;
    const garden = new RoomPen(map, id + "-front", { x: area.x, z: start + length / 2, width: area.width, depth: length }, pick);
    garden.rug(PAVING, mid, length / 2, AISLE_M, length);
    design.front?.(garden, mid);
  } else {
    (index === 2 ? PLAY_CORNER : ROSE_GARDEN).draw(room);
  }
  room.zone(id, language === "th" ? th : en, index < 2 ? "meeting" : "place", colour);
  return [{ x: area.x, laneZ: lot.laneZ, lot: area, team: false }];
}
