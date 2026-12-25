import type { LocalText } from "../artLibrary/index.js";
import type { RoomLayout } from "../roomLayout.js";
import type { GroundsDesign, PlaceDesign } from "./designTypes.js";
import { ARRIVAL_SQUARE, GROUNDS } from "./grounds/index.js";
import { HOUSE_DESIGNS } from "./houses/index.js";
import { MapPen, type FloorLook, type WallLook } from "./mapPen.js";
import { PLACE_NEEDS } from "./places/index.js";
import { RoomPen } from "./roomPen.js";
import { seededPick, type SeededPick } from "./seededPick.js";
import { drawStreets } from "./streets.js";
import { NOOK, planVillage, TEAM_AISLE_M, TEAM_CORNER_WIDTH_M, teamHouseSize, VILLAGE_FRONT_M, type VillageLot } from "./villagePlan.js";

export type VillageLanguage = keyof LocalText;
export type VillageInputs = { teamCount: number; peoplePerTeam: number; teamNames?: readonly string[]; seed?: number; language?: VillageLanguage };
export type GeneratedVillage = { layout: RoomLayout; /** Mistakes in the designs; a test keeps this empty. */ issues: readonly string[] };

const PATH: FloorLook = ["paving"], GROUND: FloorLook = ["grass"], DOOR_M = 2, SIDE_DOOR_M = 1.6, DEFAULT_SEED = 7;
/** Walls between two rooms of one building are shared; the inner areas lie this far apart. */
const SHARED_WALL_M = 0.2;
/** The front door keeps free of the team's table. */
const CORNER_DOOR_M = 2;
const PARK_BEHIND_M = 1.6, SPARE_FRONT_SHARE = 0.3;
const WORDS = { team: { en: "Team", th: "ทีม" }, desk: { en: "Office", th: "Office" } } as const satisfies Record<string, LocalText>;

type Village = { map: MapPen; pick: SeededPick; language: VillageLanguage };

/** Makes the map of a company: a house for each team, shared rooms, a square and gardens. The same inputs always give the same map. */
export function generateVillage({ teamCount, peoplePerTeam, teamNames = [], seed = DEFAULT_SEED, language = "en" }: VillageInputs): GeneratedVillage {
  const wanted = wantedPlaces(teamCount * peoplePerTeam), plan = planVillage(teamCount, peoplePerTeam, frontNeededM(wanted)), village: Village = { map: new MapPen(), pick: seededPick(seed), language }, { map, pick } = village;
  plan.terraces.forEach((terrace, i) => map.floor(`terrace-${i + 1}`, terrace.area, GROUND, { rise: terrace.rise }));
  plan.lanes.forEach((lane, i) => map.floor(`lane-${i + 1}`, lane.area, PATH));
  plan.avenues.forEach((area, i) => map.floor(`avenue-${i + 1}`, area, PATH));
  plan.steps.forEach((steps, i) => map.floor(`steps-${i + 1}`, steps.area, ["slabs"], { rise: steps.rise, ...(steps.from ? { from: steps.from } : {}), steps: "north" }));

  const byDistance = (kind: VillageLot["kind"]) => plan.lots.filter((lot) => lot.kind === kind).sort((a, b) => Math.hypot(a.area.x - plan.spawn.x, a.area.z - plan.spawn.z) - Math.hypot(b.area.x - plan.spawn.x, b.area.z - plan.spawn.z));
  const houses = plan.lots.filter((lot) => lot.kind === "team"), first = pick.number() * HOUSE_DESIGNS.length | 0;
  houses.forEach((lot, i) => { if (i < teamCount) drawHouse(village, lot, i, peoplePerTeam, teamNames[i]?.trim() || `${WORDS.team[language]} ${i + 1}`, HOUSE_DESIGNS[(first + i) % HOUSE_DESIGNS.length]!); });
  drawPlaces(village, byDistance("commons"), wanted);
  drawGrounds(village, byDistance("square"), [...byDistance("park"), ...houses.slice(teamCount)]);
  drawStreets(map, plan, pick);
  return { layout: map.layout({ width: plan.width, depth: plan.depth }, GROUND, plan.spawn), issues: map.issues };
}

/** The garden strip in front of a building, with the way from the lane to its door. */
function frontGarden({ map, pick }: Village, id: string, area: VillageLot["area"], doorX: number, mirrored = false): RoomPen {
  const pen = new RoomPen(map, `${id}-front`, { x: area.x, z: area.z + area.depth / 2 + SHARED_WALL_M + VILLAGE_FRONT_M / 2, width: area.width, depth: VILLAGE_FRONT_M }, pick, mirrored);
  pen.rug(PATH, doorX, VILLAGE_FRONT_M / 2, DOOR_M, VILLAGE_FRONT_M);
  return pen;
}

function drawHouse(village: Village, lot: VillageLot, index: number, people: number, name: string, design: (typeof HOUSE_DESIGNS)[number]): void {
  const { nookColumns } = teamHouseSize(people), id = `team-${index + 1}`, mirrored = index % 2 === 1, room = new RoomPen(village.map, id, lot.area, village.pick, mirrored);
  const nooksWidth = nookColumns * NOOK.widthM, doorX = nooksWidth + TEAM_CORNER_WIDTH_M / 2;
  room.build({ ...design.look, doors: [{ side: "south", at: doorX, width: DOOR_M, kind: "opening" }, { side: "west", at: NOOK.depthM + TEAM_AISLE_M / 2, width: SIDE_DOOR_M, kind: "opening" }] });
  for (let i = 0; i < people; i += 1) {
    const south = i >= nookColumns, nook = room.part(`office-${i + 1}`, (i % nookColumns) * NOOK.widthM, south ? NOOK.depthM + TEAM_AISLE_M : 0, NOOK.widthM, NOOK.depthM);
    nook.zone(`${id}-office-${i + 1}`, `${name} ${WORDS.desk[village.language]} ${i + 1}`, "private", design.colour);
    design.nook(nook, { index: i, south });
  }
  const corner = room.part("corner", nooksWidth, 0, TEAM_CORNER_WIDTH_M, room.depth);
  corner.zone(`${id}-table`, name, "meeting", design.colour, { x: corner.width / 2, z: (corner.depth - CORNER_DOOR_M) / 2, width: corner.width, depth: corner.depth - CORNER_DOOR_M });
  design.corner(corner, people);
  design.front(frontGarden(village, id, lot.area, doorX, mirrored), doorX);
}

/** The shared rooms of a company, the most needed first. */
const wantedPlaces = (people: number): PlaceDesign[] => PLACE_NEEDS.flatMap(({ design, count }) => Array<PlaceDesign>(count(people)).fill(design));
/** House front for these rooms: a little more than their smallest width, because they rarely fill a building exactly. */
const frontNeededM = (rooms: readonly PlaceDesign[]) => rooms.reduce((sum, { minWidth, maxWidth }) => sum + minWidth + (maxWidth - minWidth) * SPARE_FRONT_SHARE + SHARED_WALL_M, 0);

/** Gives every room the nearest building with enough space. Rooms beside each other share a wall and grow until the building is full. */
function drawPlaces(village: Village, lots: readonly VillageLot[], wanted: readonly PlaceDesign[]): void {
  const buildings = lots.map((lot) => ({ lot, rooms: [] as PlaceDesign[], free: lot.area.width + SHARED_WALL_M })), numbers = new Map<string, number>();
  const add = (building: (typeof buildings)[number], design: PlaceDesign) => { building.rooms.push(design); building.free -= design.minWidth + SHARED_WALL_M; };
  for (const design of wanted) { const building = buildings.find(({ free }) => free >= design.minWidth + SHARED_WALL_M); if (building) add(building, design); else village.map.issues.push(`no space for ${design.id}`); }
  for (const building of buildings) {
    // Free width that the rooms cannot fill by growing gets the first design that fits, most often one more room to talk.
    for (;;) { const spare = building.free - growthM(building.rooms), extra = [...PLACE_NEEDS].sort((a, b) => a.design.minWidth - b.design.minWidth).find(({ design }) => design.kind === "meeting" && design.minWidth + SHARED_WALL_M <= spare); if (!extra) break; add(building, extra.design); }
    const { lot, rooms, free } = building, growth = growthM(rooms), grow = growth ? Math.min(1, free / growth) : 0, spare = Math.max(0, free - growth);
    let x = lot.area.x - lot.area.width / 2 + spare / 2;
    rooms.forEach((design, i) => {
      const width = design.minWidth + (design.maxWidth - design.minWidth) * grow, number = (numbers.get(design.id) ?? 0) + 1, east = rooms[i + 1];
      numbers.set(design.id, number);
      drawPlace(village, design, number, { ...lot.area, x: x + width / 2, width }, i > 0, east?.looks[(numbers.get(east.id) ?? 0) % east.looks.length]!.wall);
      x += width + SHARED_WALL_M;
    });
  }
}
const growthM = (rooms: readonly PlaceDesign[]) => rooms.reduce((sum, design) => sum + design.maxWidth - design.minWidth, 0);
function drawPlace(village: Village, design: PlaceDesign, number: number, area: VillageLot["area"], hasWest: boolean, east: WallLook | undefined): void {
  const id = `${design.id}-${number}`, room = new RoomPen(village.map, id, area, village.pick), doorX = area.width / 2, look = (number - 1) % design.looks.length;
  room.build({ ...design.looks[look]!, doors: [{ side: "south", at: doorX, width: DOOR_M, kind: "opening" }], walls: hasWest ? { west: null } : {}, ...(east ? { eastOutside: east } : {}) });
  const name = design.name[village.language];
  room.zone(id, number > 1 || design.kind === "meeting" ? `${name} ${number}` : name, design.kind, design.colour);
  design.draw(room, { doorX, look });
  const garden = frontGarden(village, id, area, doorX);
  design.front?.(garden, doorX);
}

function drawGrounds(village: Village, squares: readonly VillageLot[], parks: readonly VillageLot[]): void {
  const numbers = new Map<string, number>();
  let next = 0;
  const draw = (lot: VillageLot, design: GroundsDesign) => {
    const number = (numbers.get(design.id) ?? 0) + 1, id = `${design.id}-${number}`, pen = new RoomPen(village.map, id, lot.area, village.pick);
    numbers.set(design.id, number);
    if (design.kind) pen.zone(id, number > 1 ? `${design.name[village.language]} ${number}` : design.name[village.language], design.kind, design.colour ?? "#8fbf6a");
    design.draw(pen);
  };
  const fitting = (lot: VillageLot) => { for (let i = 0; i < GROUNDS.length; i += 1) { const design = GROUNDS[(next + i) % GROUNDS.length]!; if (design.minWidth <= lot.area.width && design.minDepth <= lot.area.depth) { next += i + 1; return design; } } return undefined; };
  squares.forEach((lot, i) => { const design = i === 0 ? ARRIVAL_SQUARE : fitting(lot); if (design) draw(lot, design); });
  for (const lot of parks) {
    // A garden needs no room for walls: it reaches from behind the houses beside it to the lane.
    const { area } = lot, garden = { ...lot, area: { ...area, z: area.z + (VILLAGE_FRONT_M - PARK_BEHIND_M) / 2, depth: area.depth + VILLAGE_FRONT_M + PARK_BEHIND_M } }, design = fitting(garden);
    if (design) draw(garden, design);
  }
}
