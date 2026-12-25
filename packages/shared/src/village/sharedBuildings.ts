import type { PlaceDesign, ShellLook } from "./designTypes.js";
import type { MapPen, WallLook } from "./mapPen.js";
import { PAVING } from "./outdoors/groundWork.js";
import type { FrontDoor } from "./outdoors/wayside.js";
import { PLACE_NEEDS } from "./places/index.js";
import { nameCounts, roomName, type NameCount, type VillageLanguage } from "./roomNames.js";
import { RoomPen } from "./roomPen.js";
import type { SeededPick } from "./seededPick.js";
import { LANE_M, VILLAGE_FRONT_M, type VillageLot } from "./villageMeasures.js";

const DOOR_M = 2, WAY_OVERLAP_M = 0.4;
/** Walls between two rooms of one building are shared; the inner areas lie this far apart. */
const SHARED_WALL_M = 0.2;
/** Buildings with shared rooms hold up to this much. A room that wants more than BIG_ROOM_M starts a building of its own. */
const BUILDING_MOST_M = 25, BIG_ROOM_M = 9, ROOM_GROWTH = [0.55, 0.35, 0.7, 0.45] as const;
/** Small companies get smaller rooms, so that their village stays cosy. */
const SMALL_COMPANY = 12, SMALL_GROWTH = 0.4;

/** The shared rooms of a company, the most needed first. */
const wantedPlaces = (people: number): PlaceDesign[] => PLACE_NEEDS.flatMap(({ design, count }) => Array<PlaceDesign>(count(people)).fill(design));
export type Building = { rooms: { design: PlaceDesign; width: number }[]; width: number };
/** Puts rooms together into buildings of different sizes. The most needed rooms are in the first buildings, which stand nearest to the square. */
function groupRooms(wanted: readonly PlaceDesign[], growth: number): Building[] {
  const buildings: Building[] = [];
  wanted.forEach((design, i) => {
    const width = Math.round((design.minWidth + (design.maxWidth - design.minWidth) * growth * ROOM_GROWTH[i % ROOM_GROWTH.length]!) * 4) / 4, big = design.minWidth >= BIG_ROOM_M;
    const home = buildings.find((building) => building.width + SHARED_WALL_M + width <= BUILDING_MOST_M && !building.rooms.some((room) => room.design === design || (big && room.design.minWidth >= BIG_ROOM_M)));
    if (home) { home.rooms.push({ design, width }); home.width += SHARED_WALL_M + width; } else buildings.push({ rooms: [{ design, width }], width });
  });
  return buildings;
}
/** The buildings with shared rooms that a company of this size needs. */
export const sharedBuildings = (people: number): Building[] => groupRooms(wantedPlaces(people), people <= SMALL_COMPANY ? SMALL_GROWTH : 1);

type Work = { map: MapPen; pick: SeededPick; language: VillageLanguage; doors: FrontDoor[]; count: ReturnType<typeof nameCounts> };
/** Draws all shared rooms on their lots and gives their front doors. */
export function drawBuildings(map: MapPen, pick: SeededPick, lots: readonly VillageLot[], buildings: readonly Building[], language: VillageLanguage): FrontDoor[] {
  const work: Work = { map, pick, language, doors: [], count: nameCounts(buildings.flatMap(({ rooms }) => rooms.map(({ design }) => design.id))) };
  for (const lot of lots) if (lot.kind === "shared") drawBuilding(work, lot, buildings[lot.index]!);
  return work.doors;
}
/** The `number`th room of a design, counted from 1, gets the next look. */
const lookOf = ({ looks }: PlaceDesign, number: number): ShellLook => looks[(number - 1) % looks.length]!;

/** Where the way from a door meets the lane: a little inside it. */
export const laneEdge = (laneZ: number) => laneZ - LANE_M / 2 + WAY_OVERLAP_M;
/** The garden strip in front of a building with shared rooms, with the way from its door to the lane. */
function frontGarden({ map, pick, doors }: Work, id: string, area: VillageLot["area"], laneZ: number, doorX: number): RoomPen {
  const north = area.z + area.depth / 2 + SHARED_WALL_M, pen = new RoomPen(map, `${id}-front`, { x: area.x, z: north + VILLAGE_FRONT_M / 2, width: area.width, depth: VILLAGE_FRONT_M }, pick), long = laneEdge(laneZ) - north;
  doors.push({ x: pen.worldX(doorX), laneZ, lot: area, team: false });
  pen.rug(PAVING, doorX, long / 2, DOOR_M, long);
  return pen;
}

/** Rooms beside each other share a wall. */
function drawBuilding(work: Work, lot: VillageLot, { rooms, width }: Building): void {
  let x = lot.area.x - width / 2;
  rooms.forEach(({ design, width: wide }, i) => {
    const order = work.count(design.id), east = rooms[i + 1]?.design;
    drawPlace(work, design, order, { ...lot, area: { ...lot.area, x: x + wide / 2, width: wide } }, i > 0, east && lookOf(east, work.count(east.id, false).number + 1).wall);
    x += wide + SHARED_WALL_M;
  });
}
function drawPlace(work: Work, design: PlaceDesign, order: NameCount, { area, laneZ }: VillageLot, hasWest: boolean, east: WallLook | undefined): void {
  const { number } = order, id = `${design.id}-${number}`, from = work.map.props.length, room = new RoomPen(work.map, id, area, work.pick), doorX = area.width / 2;
  room.build({ ...lookOf(design, number), doors: [{ side: "south", at: doorX, width: DOOR_M, kind: "opening" }], walls: hasWest ? { west: null } : {}, ...(east ? { eastOutside: east } : {}) });
  design.draw(room, { doorX, look: (number - 1) % design.looks.length });
  room.zone(id, roomName(design, order, work.map.props.slice(from), work.language), design.kind, design.colour);
  const garden = frontGarden(work, id, area, laneZ, doorX);
  design.front?.(garden, doorX);
}
