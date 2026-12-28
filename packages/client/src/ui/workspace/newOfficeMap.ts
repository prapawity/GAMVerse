import {
  CAMPUS_MAX_TEAM_PEOPLE, MAX_TEAM_PEOPLE, SUGGESTED_TEAM_PEOPLE_COUNT, createCampusOfficeDraft, generateVillage, isTerrainTooDetailed,
  officeDesksPerTeam, villagePartsFit, villageTeamZonesFit, villageVariantForOffice, type RoomLayout, type VillageLanguage,
} from "@gammyverse/shared";
import { sayNow } from "../words/sayNow";
import type { PlainKey, WordKey } from "../words/words";
import { MAX_OFFICE_TEAM_COUNT } from "./teamNames";

/** The maps a new office can start with, the recommended one first. */
export const NEW_OFFICE_MAPS = {
  village: { word: "create.village", help: "create.villageHelp" },
  campus: { word: "create.campus", help: "create.campusHelp" },
  "campus-empty": { word: "create.empty", help: "create.emptyHelp" },
} as const satisfies Record<string, { word: PlainKey; help: WordKey }>;
export type NewOfficeMapKind = keyof typeof NEW_OFFICE_MAPS;

export const NEW_OFFICE_PEOPLE_COUNT = 20;
export const PEOPLE_MIN_COUNT = 1, PEOPLE_MAX_COUNT = 4_000;
export const peopleCountFits = (people: number) => Number.isInteger(people) && people >= PEOPLE_MIN_COUNT && people <= PEOPLE_MAX_COUNT;
/** What somebody typed for a count. NaN while it is empty or no whole number, so that it never counts as 0. */
export const wholeNumber = (text: string): number => /^\d+$/.test(text.trim()) ? Number(text.trim()) : Number.NaN;
/** Automatic suggestions keep the existing sixteen-person teams. Larger village teams are an explicit choice. */
export { SUGGESTED_TEAM_PEOPLE_COUNT };
export const teamPeopleLimit = (kind: NewOfficeMapKind) => kind === "village" ? MAX_TEAM_PEOPLE : CAMPUS_MAX_TEAM_PEOPLE;
export const minimumTeamCount = (people: number, kind: NewOfficeMapKind) => Math.ceil(people / teamPeopleLimit(kind));

/** Every team gets the same number of desks; when people do not divide evenly a few desks stay free. NaN when it cannot be made. */
export function desksPerTeam(people: number, teams: number, kind: NewOfficeMapKind = "village"): number {
  const desks = officeDesksPerTeam(people, teams);
  return desks <= teamPeopleLimit(kind) ? desks : Number.NaN;
}

/** So many teams that everybody has a desk. 100 people are 7 teams. */
export const teamsNeeded = (people: number) => Number.isInteger(people) && people > 0 ? Math.min(MAX_OFFICE_TEAM_COUNT, Math.ceil(people / SUGGESTED_TEAM_PEOPLE_COUNT)) : 1;
/** The number that the person chose stays as long as it is enough for the people; otherwise the number is found by itself again. */
export const keptTeamCount = (people: number, chosen: number | null, kind: NewOfficeMapKind = "village") => chosen !== null && !Number.isNaN(desksPerTeam(people, chosen, kind)) ? chosen : null;

/** A map choice preserves entered teams so unsupported sizes can show the existing correction help. */
export function officeCreationCounts(people: number, chosen: number | null, kind: NewOfficeMapKind) {
  const teams = chosen ?? teamsNeeded(people), desks = desksPerTeam(people, teams, kind), valid = peopleCountFits(people) && !Number.isNaN(desks);
  const paired = valid && kind === "village" && Boolean(villageVariantForOffice(people, teams));
  return { teams, desks, valid, paired };
}

/** `language`: the places of a village get their names in it, and keep them. The names of a space campus are translated when they are shown (places/campusNames.ts). */
export type NewOfficeInputs = { kind: NewOfficeMapKind; people: number; teamNames: readonly string[]; seed: number; language: VillageLanguage };
export function newOfficeMap({ kind, people, teamNames, seed, language }: NewOfficeInputs): RoomLayout {
  const teamCount = teamNames.length, peoplePerTeam = desksPerTeam(people, teamCount, kind);
  if (Number.isNaN(peoplePerTeam)) throw new Error(sayNow("create.teamTooLarge", { most: teamPeopleLimit(kind) }));
  if (kind === "village") {
    // Creation saves the office, map and furniture separately. Check capacity before the first request.
    if (!villageTeamZonesFit(teamCount, peoplePerTeam)) throw new Error(sayNow("create.villageTooLarge"));
    const { layout } = generateVillage({ teamCount, peoplePerTeam, teamNames, seed, language });
    if (!villagePartsFit(layout) || isTerrainTooDetailed(layout)) throw new Error(sayNow("create.villageTooLarge"));
    return layout;
  }
  return createCampusOfficeDraft({ totalPeople: teamCount * peoplePerTeam, peoplePerTeam, teamCount, teamNames: [...teamNames], seed }, kind === "campus" ? "furnished" : "empty").layout;
}
