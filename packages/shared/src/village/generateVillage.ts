import type { LocalText } from "../artLibrary/index.js";
import type { RoomLayout } from "../roomLayout.js";
import type { GroundsDesign, PlaceDesign } from "./designTypes.js";
import { ARRIVAL_SQUARE, GROUNDS } from "./grounds/index.js";
import { drawHouse, planHouse } from "./houses/drawHouse.js";
import { HOUSE_DESIGNS } from "./houses/index.js";
import { MapPen, type WallLook } from "./mapPen.js";
import { GRASS, PAVING } from "./outdoors/groundWork.js";
import type { FrontDoor } from "./outdoors/wayside.js";
import { PLACE_NEEDS } from "./places/index.js";
import { RoomPen } from "./roomPen.js";
import { seededPick, type SeededPick } from "./seededPick.js";
import { drawGround, drawStreets } from "./streets.js";
import { LANE_M, planVillage, VILLAGE_FRONT_M, type VillageLot } from "./villagePlan.js";

export type VillageLanguage = keyof LocalText;
export type VillageInputs = { teamCount: number; peoplePerTeam: number; teamNames?: readonly string[]; seed?: number; language?: VillageLanguage };
export type GeneratedVillage = { layout: RoomLayout; /** Mistakes in the designs; a test keeps this empty. */ issues: readonly string[] };

const DOOR_M = 2, DEFAULT_SEED = 7;
/** Walls between two rooms of one building are shared; the inner areas lie this far apart. */
const SHARED_WALL_M = 0.2;
const PARK_BEHIND_M = 1.6, WAY_OVERLAP_M = 0.4;
/** Buildings with shared rooms hold up to this much. A room that wants more than BIG_ROOM_M starts a building of its own. */
const BUILDING_MOST_M = 25, BIG_ROOM_M = 9, ROOM_GROWTH = [0.55, 0.35, 0.7, 0.45] as const;
/** Small companies get smaller rooms, so that their village stays cosy. */
const SMALL_COMPANY = 12, SMALL_GROWTH = 0.4;
const GARDEN_COLOUR = "#8fbf6a";
const WORDS = { team: { en: "Team", th: "ทีม" }, desk: { en: "Office", th: "Office" } } as const satisfies Record<string, LocalText>;

type Village = { map: MapPen; pick: SeededPick; language: VillageLanguage; doors: FrontDoor[] };

/** Makes the map of a company: a house for each team, shared rooms, a square and gardens. The same inputs always give the same map. */
export function generateVillage({ teamCount, peoplePerTeam, teamNames = [], seed = DEFAULT_SEED, language = "en" }: VillageInputs): GeneratedVillage {
  const buildings = groupRooms(wantedPlaces(teamCount * peoplePerTeam), teamCount * peoplePerTeam <= SMALL_COMPANY ? SMALL_GROWTH : 1), plan = planVillage({ teamCount, peoplePerTeam, sharedWidths: buildings.map(({ width }) => width), seed });
  const village: Village = { map: new MapPen(), pick: seededPick(seed), language, doors: [] }, { map, pick, doors } = village, first = pick.number() * HOUSE_DESIGNS.length | 0;
  // Teams live in reading order. When all designs have had their turn they come again with another look and the other way round.
  const houses = plan.lots.filter((lot) => lot.kind === "team").sort((a, b) => a.row - b.row || a.area.x - b.area.x).map((lot, i) => {
    const round = Math.floor(i / HOUSE_DESIGNS.length), name = teamNames[i]?.trim() || `${WORDS.team[language]} ${i + 1}`;
    return planHouse({ id: `team-${i + 1}`, name, deskWord: WORDS.desk[language], lot, people: peoplePerTeam, design: HOUSE_DESIGNS[(first + i) % HOUSE_DESIGNS.length]!, round, mirrored: (i + round) % 2 === 1 }, plan.ways);
  });
  plan.ways.push(...houses.flatMap(({ path }) => path ?? []));
  drawGround(map, plan, pick);
  for (const house of houses) doors.push({ x: drawHouse(map, pick, house, laneEdge(house.lot.laneZ)), laneZ: house.lot.laneZ, lot: house.lot.area, team: true });
  const numbers = new Map<string, number>();
  for (const lot of plan.lots) if (lot.kind === "shared") drawBuilding(village, lot, buildings[lot.index]!, numbers);
  drawGrounds(village, plan.lots);
  drawStreets(map, plan, pick, village.doors, language);
  return { layout: map.layout({ width: plan.width, depth: plan.depth }, GRASS, plan.spawn), issues: map.issues };
}

/** Where the way from a door meets the lane: a little inside it. */
const laneEdge = (laneZ: number) => laneZ - LANE_M / 2 + WAY_OVERLAP_M;
/** The garden strip in front of a building with shared rooms, with the way from its door to the lane. */
function frontGarden({ map, pick, doors }: Village, id: string, area: VillageLot["area"], laneZ: number, doorX: number): RoomPen {
  const north = area.z + area.depth / 2 + SHARED_WALL_M, pen = new RoomPen(map, `${id}-front`, { x: area.x, z: north + VILLAGE_FRONT_M / 2, width: area.width, depth: VILLAGE_FRONT_M }, pick), long = laneEdge(laneZ) - north;
  doors.push({ x: pen.worldX(doorX), laneZ, lot: area, team: false });
  pen.rug(PAVING, doorX, long / 2, DOOR_M, long);
  return pen;
}

/** The shared rooms of a company, the most needed first. */
const wantedPlaces = (people: number): PlaceDesign[] => PLACE_NEEDS.flatMap(({ design, count }) => Array<PlaceDesign>(count(people)).fill(design));
type Building = { rooms: { design: PlaceDesign; width: number }[]; width: number };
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
/** Rooms beside each other share a wall. */
function drawBuilding(village: Village, lot: VillageLot, { rooms, width }: Building, numbers: Map<string, number>): void {
  let x = lot.area.x - width / 2;
  rooms.forEach(({ design, width: wide }, i) => {
    const number = (numbers.get(design.id) ?? 0) + 1, east = rooms[i + 1]?.design;
    numbers.set(design.id, number);
    drawPlace(village, design, number, { ...lot, area: { ...lot.area, x: x + wide / 2, width: wide } }, i > 0, east?.looks[(numbers.get(east.id) ?? 0) % east.looks.length]!.wall);
    x += wide + SHARED_WALL_M;
  });
}
function drawPlace(village: Village, design: PlaceDesign, number: number, { area, laneZ }: VillageLot, hasWest: boolean, east: WallLook | undefined): void {
  const id = `${design.id}-${number}`, room = new RoomPen(village.map, id, area, village.pick), doorX = area.width / 2, look = (number - 1) % design.looks.length;
  room.build({ ...design.looks[look]!, doors: [{ side: "south", at: doorX, width: DOOR_M, kind: "opening" }], walls: hasWest ? { west: null } : {}, ...(east ? { eastOutside: east } : {}) });
  const name = design.name[village.language];
  room.zone(id, number > 1 || design.kind === "meeting" ? `${name} ${number}` : name, design.kind, design.colour);
  design.draw(room, { doorX, look });
  const garden = frontGarden(village, id, area, laneZ, doorX);
  design.front?.(garden, doorX);
}

/** The arrival square, and gardens on the free places beside it and between the houses. */
function drawGrounds(village: Village, lots: readonly VillageLot[]): void {
  const numbers = new Map<string, number>();
  let next = 0;
  for (const lot of lots) {
    if (lot.kind === "team" || lot.kind === "shared") continue;
    const { area } = lot, ground = lot.kind === "park" ? { ...area, z: area.z + (VILLAGE_FRONT_M - PARK_BEHIND_M) / 2, depth: area.depth + VILLAGE_FRONT_M + PARK_BEHIND_M } : area;
    let design: GroundsDesign | undefined = lot.kind === "square" ? ARRIVAL_SQUARE : undefined;
    for (let i = 0; !design && i < GROUNDS.length; i += 1) { const option = GROUNDS[(next + i) % GROUNDS.length]!; if (option.minWidth <= ground.width && option.minDepth <= ground.depth) { next += i + 1; design = option; } }
    if (!design) continue;
    const number = (numbers.get(design.id) ?? 0) + 1, id = `${design.id}-${number}`, pen = new RoomPen(village.map, id, ground, village.pick);
    numbers.set(design.id, number);
    if (design.kind) pen.zone(id, number > 1 ? `${design.name[village.language]} ${number}` : design.name[village.language], design.kind, design.colour ?? GARDEN_COLOUR);
    design.draw(pen);
  }
}
