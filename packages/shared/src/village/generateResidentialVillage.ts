import { addMountStops, MAX_MOUNT_STOPS } from "../mountStops.js";
import { townTeamLimit as residentialVillageTeamLimit, TOWN_MAX_PEOPLE as RESIDENTIAL_VILLAGE_MAX_PEOPLE, type TownInputs } from "../town/generateTown.js";
import type { VillageVariant } from "./tenTeams/definition.js";
import { MapPen } from "./mapPen.js";
import { seededPick } from "./seededPick.js";
import { HOUSE_DESIGNS } from "./houses/index.js";
import { drawResidentialHouse, residentialHouseSize } from "./houses/residentialHouse.js";
import { planVillage } from "./villagePlan.js";
import { drawGround, drawStreets } from "./streets.js";
import { drawGrounds } from "./generateVillage.js";
import { sharedBuildings, drawBuildings, laneEdge } from "./sharedBuildings.js";
import { GRASS } from "./outdoors/groundWork.js";
import { pondsInRows } from "./floorRows.js";
import type { FrontDoor } from "./outdoors/wayside.js";
import { civicSizes, drawResidentialCivic } from "./residentialCivic.js";
import { MAP_LIMITS } from "../mapLimits.js";
import { compactResidentialVillage } from "./compactResidentialVillage.js";
import { fitVillageTerrain } from "./villageTerrainBudget.js";
import { MAX_TEAM_PEOPLE } from "./villageMeasures.js";

export { RESIDENTIAL_VILLAGE_MAX_PEOPLE, residentialVillageTeamLimit };
export type ResidentialVillageInputs = TownInputs & { variant?: VillageVariant };
/** The original village landscape, with enclosed personal rooms inside its team houses. */
export function generateResidentialVillage({ teamCount, peoplePerTeam, totalPeople = teamCount * peoplePerTeam, teamNames = [], seed = 7, language = "en" }: ResidentialVillageInputs) {
  if (!Number.isInteger(totalPeople) || totalPeople < 1 || totalPeople > RESIDENTIAL_VILLAGE_MAX_PEOPLE || !Number.isInteger(teamCount) || teamCount < 1 || teamCount > residentialVillageTeamLimit(totalPeople) || teamCount > totalPeople || !Number.isInteger(peoplePerTeam) || peoplePerTeam < Math.ceil(totalPeople / teamCount) || peoplePerTeam > MAX_TEAM_PEOPLE) throw new RangeError("Village supports up to 1,000 people with 1–30 people per team.");
  const pick = seededPick(seed), first = pick.number() * HOUSE_DESIGNS.length | 0;
  const buildings = sharedBuildings(totalPeople).map(building => { const rooms = building.rooms.filter(room => !["hall", "meeting-large"].includes(room.design.id)); return { rooms, width: rooms.reduce((width, room, index) => width + room.width + (index ? 0.2 : 0), 0) }; }).filter(building => building.rooms.length), civic = civicSizes(totalPeople);
  const sharedSizes = [...buildings.map(({ width }) => ({ width, depth: 9 })), ...civic];
  const plan = planVillage({ teamCount, peoplePerTeam, seed, sharedWidths: sharedSizes.map(size => size.width), sharedSizes, teamSize: residentialHouseSize(peoplePerTeam) });
  const map = new MapPen(), doors: FrontDoor[] = [];
  drawGround(map, plan, pick);
  const lots = plan.lots.filter(lot => lot.kind === "team").sort((a, b) => a.row - b.row || a.area.x - b.area.x);
  lots.forEach((lot, index) => {
    const people = Math.floor(totalPeople / teamCount) + (index < totalPeople % teamCount ? 1 : 0);
    const name = teamNames[index]?.trim() || `${language === "th" ? "ทีม" : "Team"} ${index + 1}`;
    doors.push(drawResidentialHouse(map, pick, { id: `team-${index + 1}`, floorName: teamCount === 10 && totalPeople === 140 ? "offices-floor" : "desks-floor", name, deskWord: "Office", lot, people, design: HOUSE_DESIGNS[(first + index) % HOUSE_DESIGNS.length]!, round: Math.floor(index / HOUSE_DESIGNS.length), mirrored: lot.area.x > plan.spawn.x, language }, laneEdge(lot.laneZ)));
  });
  doors.push(...drawBuildings(map, pick, plan.lots.filter(lot => lot.kind !== "shared" || lot.index < buildings.length), buildings, language));
  for (const lot of plan.lots) if (lot.kind === "shared" && lot.index >= buildings.length) doors.push(...drawResidentialCivic(map, pick, lot, lot.index - buildings.length, language, totalPeople));
  drawGrounds(map, pick, plan.lots, language, undefined, new Set(["play"]));
  const cafe = map.zones.find(zone => zone.id.startsWith("cafe-")); if (cafe) cafe.id = "village-cafe";
  drawStreets(map, plan, pick, doors, language);
  pondsInRows(map.floors);
  if ((["props", "floors", "zones", "walls", "doors"] as const).some(key => map[key].length + (key === "props" ? MAX_MOUNT_STOPS : 0) > MAP_LIMITS[key])) return compactResidentialVillage({ teamCount, peoplePerTeam, totalPeople, teamNames, seed, language });
  const layout = map.layout({ width: plan.width, depth: plan.depth }, GRASS, plan.spawn);
  if (!fitVillageTerrain(layout)) return compactResidentialVillage({ teamCount, peoplePerTeam, totalPeople, teamNames, seed, language });
  addMountStops(layout, seed, teamCount);
  return { layout, issues: map.issues, leftOut: map.leftOut };
}
