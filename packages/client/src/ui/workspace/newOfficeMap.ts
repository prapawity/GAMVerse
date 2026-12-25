import { createCampusOfficeDraft, generateVillage, type RoomLayout } from "@gammyverse/shared";
import { MAX_OFFICE_TEAM_COUNT } from "./teamNames";

/** The maps a new office can start with. */
export const NEW_OFFICE_MAPS = {
  village: { label: "Village (recommended)", hint: "A furnished house for every team, meeting rooms, a café, a square and gardens." },
  campus: { label: "Space campus", hint: "A city of the future with a furnished studio for every person." },
  "campus-empty": { label: "Space campus without furniture", hint: "The same rooms, for people who like to furnish everything themselves." },
} as const;
export type NewOfficeMapKind = keyof typeof NEW_OFFICE_MAPS;

export const NEW_OFFICE_PEOPLE_COUNT = 20;
export const TEAM_MAX_PEOPLE = 16;

/** Every team gets the same number of desks; when people do not divide evenly a few desks stay free. NaN when it cannot be made. */
export function desksPerTeam(people: number, teams: number): number {
  if (!Number.isInteger(people) || !Number.isInteger(teams) || people < 1 || teams < 1) return Number.NaN;
  const desks = Math.ceil(people / teams);
  return desks <= TEAM_MAX_PEOPLE ? desks : Number.NaN;
}

/** So many teams that everybody has a desk. 100 people are 7 teams. */
export const teamsNeeded = (people: number) => Number.isInteger(people) && people > 0 ? Math.min(MAX_OFFICE_TEAM_COUNT, Math.ceil(people / TEAM_MAX_PEOPLE)) : 1;
/** The number that the person chose stays as long as it is enough for the people; otherwise the number is found by itself again. */
export const keptTeamCount = (people: number, chosen: number | null) => chosen !== null && !Number.isNaN(desksPerTeam(people, chosen)) ? chosen : null;

export type NewOfficeInputs = { kind: NewOfficeMapKind; people: number; teamNames: readonly string[]; seed: number };
export function newOfficeMap({ kind, people, teamNames, seed }: NewOfficeInputs): RoomLayout {
  const teamCount = teamNames.length, peoplePerTeam = desksPerTeam(people, teamCount);
  if (Number.isNaN(peoplePerTeam)) throw new Error(`A team can have up to ${TEAM_MAX_PEOPLE} people. Add more teams.`);
  if (kind === "village") return generateVillage({ teamCount, peoplePerTeam, teamNames, seed }).layout;
  return createCampusOfficeDraft({ totalPeople: teamCount * peoplePerTeam, peoplePerTeam, teamCount, teamNames: [...teamNames], seed }, kind === "campus" ? "furnished" : "empty").layout;
}
