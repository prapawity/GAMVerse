import type { LocalText } from "../artLibrary/index.js";
import type { RoomLayout } from "../roomLayout.js";
import type { GroundsDesign } from "./designTypes.js";
import { ARRIVAL_SQUARE, GROUNDS } from "./grounds/index.js";
import { pondsInRows } from "./floorRows.js";
import { drawHouse, planHouse } from "./houses/drawHouse.js";
import { bayOf } from "./houses/forms.js";
import { HOUSE_DESIGNS } from "./houses/index.js";
import { MapPen } from "./mapPen.js";
import { GRASS } from "./outdoors/groundWork.js";
import type { FrontDoor } from "./outdoors/wayside.js";
import { gardenName, nameCounts, type VillageLanguage } from "./roomNames.js";
import { RoomPen } from "./roomPen.js";
import { seededPick, type SeededPick } from "./seededPick.js";
import { drawBuildings, laneEdge, sharedBuildings } from "./sharedBuildings.js";
import { drawGround, drawStreets } from "./streets.js";
import { gardenGround } from "./villageEdges.js";
import { planVillage, type VillageLot } from "./villagePlan.js";

export type { VillageLanguage } from "./roomNames.js";
export type VillageInputs = { teamCount: number; peoplePerTeam: number; teamNames?: readonly string[]; seed?: number; language?: VillageLanguage };
export type GeneratedVillage = { layout: RoomLayout; /** Mistakes in the designs; a test keeps this empty. */ issues: readonly string[]; /** Things that a design puts where the server refuses them. */ leftOut: readonly string[] };

const DEFAULT_SEED = 7;
const GARDEN_COLOUR = "#8fbf6a";
const WORDS = { team: { en: "Team", th: "ทีม" }, desk: { en: "Office", th: "Office" } } as const satisfies Record<string, LocalText>;

/** Makes the map of a company: a house for each team, shared rooms, a square and gardens. The same inputs always give the same map. */
export function generateVillage({ teamCount, peoplePerTeam, teamNames = [], seed = DEFAULT_SEED, language = "en" }: VillageInputs): GeneratedVillage {
  const pick = seededPick(seed), first = pick.number() * HOUSE_DESIGNS.length | 0, designOf = (team: number) => HOUSE_DESIGNS[(first + team) % HOUSE_DESIGNS.length]!, roundOf = (team: number) => Math.floor(team / HOUSE_DESIGNS.length);
  const buildings = sharedBuildings(teamCount * peoplePerTeam), plan = planVillage({ teamCount, peoplePerTeam, sharedWidths: buildings.map(({ width }) => width), seed, bays: (team) => { const { looks } = designOf(team); return bayOf(looks[roundOf(team) % looks.length]!.form, peoplePerTeam); } });
  const map = new MapPen(), doors: FrontDoor[] = [];
  // Teams live in reading order. When all designs have had their turn they come again with another look. The front door lies at the end of the house that is nearer to the avenue.
  const middle = plan.spawn.x;
  const houses = plan.lots.filter((lot) => lot.kind === "team").sort((a, b) => a.row - b.row || a.area.x - b.area.x).map((lot, i) => {
    const name = teamNames[i]?.trim() || `${WORDS.team[language]} ${i + 1}`;
    return planHouse({ id: `team-${i + 1}`, name, deskWord: WORDS.desk[language], lot, people: peoplePerTeam, design: designOf(i), round: roundOf(i), mirrored: lot.area.x > middle }, plan.ways);
  });
  plan.ways.push(...houses.flatMap(({ path }) => path ?? []));
  drawGround(map, plan, pick);
  for (const house of houses) doors.push({ x: drawHouse(map, pick, house, laneEdge(house.lot.laneZ)), laneZ: house.lot.laneZ, lot: house.lot.area, team: true });
  doors.push(...drawBuildings(map, pick, plan.lots, buildings, language));
  drawGrounds(map, pick, plan.lots, language);
  drawStreets(map, plan, pick, doors, language);
  pondsInRows(map.floors);
  const layout = map.layout({ width: plan.width, depth: plan.depth }, GRASS, plan.spawn);
  return { layout, issues: map.issues, leftOut: map.leftOut };
}

/** The arrival square, and gardens on the free places beside it and between the houses. */
function drawGrounds(map: MapPen, pick: SeededPick, lots: readonly VillageLot[], language: VillageLanguage): void {
  let next = 0;
  const gardens = lots.flatMap((lot): { design: GroundsDesign; ground: VillageLot["area"] }[] => {
    if (lot.kind === "team" || lot.kind === "shared") return [];
    const ground = gardenGround(lot);
    let design: GroundsDesign | undefined = lot.kind === "square" ? ARRIVAL_SQUARE : undefined;
    for (let i = 0; !design && i < GROUNDS.length; i += 1) { const option = GROUNDS[(next + i) % GROUNDS.length]!; if (option.minWidth <= ground.width && option.minDepth <= ground.depth) { next += i + 1; design = option; } }
    return design ? [{ design, ground }] : [];
  });
  const count = nameCounts(gardens.map(({ design }) => design.id));
  for (const { design, ground } of gardens) {
    const order = count(design.id), id = `${design.id}-${order.number}`, pen = new RoomPen(map, id, ground, pick);
    if (design.kind) pen.zone(id, gardenName(design.name, order, language), design.kind, design.colour ?? GARDEN_COLOUR);
    design.draw(pen);
  }
}
