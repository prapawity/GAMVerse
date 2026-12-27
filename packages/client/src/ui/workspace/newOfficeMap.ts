import { createCampusOfficeDraft, generateVillage, villageVariantForOffice, type RoomLayout, type VillageLanguage } from "@gammyverse/shared";
import { sayNow } from "../words/sayNow";
import type { PlainKey } from "../words/words";
import { MAX_OFFICE_TEAM_COUNT } from "./teamNames";

/** The maps a new office can start with, the recommended one first. */
export const NEW_OFFICE_MAPS = {
  village: { word: "create.village", help: "create.villageHelp" },
  campus: { word: "create.campus", help: "create.campusHelp" },
  "campus-empty": { word: "create.empty", help: "create.emptyHelp" },
} as const satisfies Record<string, { word: PlainKey; help: PlainKey }>;
export type NewOfficeMapKind = keyof typeof NEW_OFFICE_MAPS;

export const NEW_OFFICE_PEOPLE_COUNT = 20;
export const PEOPLE_MIN_COUNT = 1, PEOPLE_MAX_COUNT = 4_000;
export const peopleCountFits = (people: number) => Number.isInteger(people) && people >= PEOPLE_MIN_COUNT && people <= PEOPLE_MAX_COUNT;
/** What somebody typed for a count. NaN while it is empty or no whole number, so that it never counts as 0. */
export const wholeNumber = (text: string): number => /^\d+$/.test(text.trim()) ? Number(text.trim()) : Number.NaN;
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

/** `language`: the places of a village get their names in it, and keep them. The names of a space campus are translated when they are shown (places/campusNames.ts). */
export type NewOfficeInputs = { kind: NewOfficeMapKind; people: number; teamNames: readonly string[]; seed: number; language: VillageLanguage };
export function newOfficeMap({ kind, people, teamNames, seed, language }: NewOfficeInputs): RoomLayout {
  const teamCount = teamNames.length, peoplePerTeam = desksPerTeam(people, teamCount);
  if (Number.isNaN(peoplePerTeam)) throw new Error(sayNow("create.teamTooLarge", { most: TEAM_MAX_PEOPLE }));
  if (kind === "village") {
    const variant = villageVariantForOffice(people, teamCount);
    return generateVillage({ teamCount, peoplePerTeam, teamNames, seed, language, ...(variant ? { variant } : {}) }).layout;
  }
  return createCampusOfficeDraft({ totalPeople: teamCount * peoplePerTeam, peoplePerTeam, teamCount, teamNames: [...teamNames], seed }, kind === "campus" ? "furnished" : "empty").layout;
}
