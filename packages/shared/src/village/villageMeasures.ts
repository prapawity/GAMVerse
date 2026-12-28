import type { VillageVariant } from "./tenTeams/definition.js";
import type { Area } from "./mapPen.js";

/** The preset has a fixed size. New offices use that size as their minimum. */
export const TEN_TEAM_PEOPLE = 14;
export const MIN_OFFICE_TEAM_PEOPLE = TEN_TEAM_PEOPLE;
export const MAX_TEAM_PEOPLE = 30;
/** Automatic form suggestions and groups without a known team on a move. */
export const SUGGESTED_TEAM_PEOPLE_COUNT = 16;
/** Moves can keep smaller houses. Round up so everyone has a desk. */
export function dividedTeamSize(people: number, teams: number): number {
  if (!Number.isSafeInteger(people) || !Number.isSafeInteger(teams) || people < 1 || teams < 1) return Number.NaN;
  return Math.ceil(people / teams);
}
/** Creation only. An oversized team needs a correction, never a reduced desk count. */
export function officeDesksPerTeam(people: number, teams: number, most: number = MAX_TEAM_PEOPLE): number {
  const desks = Math.max(MIN_OFFICE_TEAM_PEOPLE, dividedTeamSize(people, teams));
  return desks <= most ? desks : Number.NaN;
}
/** The land goes on this far beyond the edge of the map, so that a village never ends like a model on a table. */
export const BEYOND_M = 14;
/** One person's place in a team house. */
export const NOOK = { widthM: 3, depthM: 3.1 } as const;
export const TEAM_AISLE_M = 2.6, TEAM_CORNER_WIDTH_M = 5.2, SHARED_HOUSE_DEPTH_M = 9;
const ONE_ROW_PEOPLE = 3;
/** A wall on the south side of a place hides 2 m of the ground north of it on the 2D map; the rest shows a hedge beside the lane. */
export const VILLAGE_BEHIND_M = 2.8;
/** The garden that belongs to the design of a building, and how far buildings stand back behind it. */
export const VILLAGE_FRONT_M = 2.4;
/** Ways, and the ground kept for them, because they wind a little. */
export const STREET_M = 4.2, LANE_M = 2.6, TRAIL_M = 1.7, AVENUE_M = 3.2;

/** garden: open ground beside the square. park: open ground between the houses of a row or at its end. */
export type VillageLot = { kind: "team" | "shared" | "square" | "garden" | "park"; index: number; row: number; area: Area; level: number; /** Middle of the way in front. */ laneZ: number };
/** street: the wide one through the middle. avenue: from north to south. lane: in front of a row. trail: a trodden path. */
export type VillageWay = { kind: "street" | "avenue" | "lane" | "trail"; area: Area };
/** A round place where ways cross. */
export type VillageCrossing = { x: number; z: number; size: number; main: boolean };
export type VillageSteps = { area: Area; from: number; rise: number; /** Where the higher ground lies; most stairs climb to the north. */ up?: "south" };
/** The front of higher ground. `walled` parts have a dry stone wall, the others show bare earth. */
export type VillageLedge = { x: number; z: number; width: number; rise: number; walled: boolean };
export type VillageBridge = { area: Area; wide: boolean };
/** Free ground beside the village: the view from the hill, a fire place at the river, small glades in the wood. */
export type VillageClearing = { kind: "view" | "fire" | "glade"; area: Area; laneZ: number };
export type VillageNeeds = { variant?: VillageVariant; teamCount: number; peoplePerTeam: number; /** Widths of the buildings with shared rooms, the most needed first. */ sharedWidths: readonly number[]; sharedSizes?: readonly { width: number; depth: number }[]; teamSize?: { width: number; depth: number }; seed?: number; /** How far the house of the team with this number, in reading order from 0, stands out behind its lot. */ bays?: (team: number) => number };

/** Inner size of the house of a team. */
export function teamHouseSize(people: number): { width: number; depth: number; nookColumns: number; nookRows: 1 | 2 } {
  const nookRows = people <= ONE_ROW_PEOPLE ? 1 : 2, nookColumns = Math.ceil(people / nookRows);
  return { width: nookColumns * NOOK.widthM + TEAM_CORNER_WIDTH_M, depth: nookRows * NOOK.depthM + TEAM_AISLE_M, nookColumns, nookRows };
}

const GRID_M = 0.25;
/** Heights change only on this grid, on which people's steps are checked. */
export const onGrid = (value: number) => Math.round(value / GRID_M) * GRID_M;
export const between = (west: number, east: number, north: number, south: number): Area => ({ x: (west + east) / 2, z: (north + south) / 2, width: east - west, depth: south - north });

