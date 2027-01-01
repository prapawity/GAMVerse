import { CAMPUS_MAX_TEAM_PEOPLE, MAX_TEAM_PEOPLE, MIN_OFFICE_TEAM_PEOPLE, SUGGESTED_TEAM_PEOPLE_COUNT, campusTeamZonesFit, officeDesksPerTeam, createCampusOfficeDraft, generateGardenTown, generateResidentialVillage, RESIDENTIAL_VILLAGE_MAX_PEOPLE, residentialVillageTeamLimit, TOWN_MAX_PEOPLE, townTeamLimit, villageVariantForOffice, type RoomLayout, type VillageLanguage } from "@gammyverse/shared";
import { addTemplateSports } from "@gammyverse/shared";
import { sayNow } from "../words/sayNow";
import { sayer, type PlainKey, type WordKey } from "../words/words";
import { MAX_OFFICE_TEAM_COUNT } from "./teamNames";

/** The maps a new office can start with, the recommended one first. */
export const NEW_OFFICE_MAPS = {
  village: { word: "create.village", help: "create.villageHelp" },
  town: { word: "create.town", help: "create.townHelp" },
  "campus-empty": { word: "create.empty", help: "create.emptyHelp" },
} as const satisfies Record<string, { word: PlainKey; help: WordKey }>;
export type NewOfficeMapKind = keyof typeof NEW_OFFICE_MAPS;

export const PEOPLE_MIN_COUNT = 1, PEOPLE_MAX_COUNT = 4_000;
export const maxPeopleForOfficeMap = (kind: NewOfficeMapKind) => kind === "town" ? TOWN_MAX_PEOPLE : kind === "village" ? RESIDENTIAL_VILLAGE_MAX_PEOPLE : PEOPLE_MAX_COUNT;
export const peopleCountFits = (people: number, most = PEOPLE_MAX_COUNT) => Number.isInteger(people) && people >= PEOPLE_MIN_COUNT && people <= most;
/** What somebody typed for a count. NaN while it is empty or no whole number, so that it never counts as 0. */
export const wholeNumber = (text: string): number => /^\d+$/.test(text.trim()) ? Number(text.trim()) : Number.NaN;
export { SUGGESTED_TEAM_PEOPLE_COUNT };
export const teamPeopleLimit = (kind: NewOfficeMapKind) => kind !== "campus-empty" ? MAX_TEAM_PEOPLE : CAMPUS_MAX_TEAM_PEOPLE;

export function desksPerTeam(people: number, teams: number, kind: NewOfficeMapKind = "village"): number {
  if (kind === "campus-empty") return officeDesksPerTeam(people, teams, teamPeopleLimit(kind));
  if (!Number.isInteger(people) || !Number.isInteger(teams) || people < 1 || teams < 1) return Number.NaN;
  const desks = Math.ceil(people / teams);
  return desks <= teamPeopleLimit(kind) ? desks : Number.NaN;
}

/** Each additional team needs at least the same rooms. Compute the largest
 * possible headcount for each team count once, without generating a map. */
function teamCapacities(kind: NewOfficeMapKind) {
  return Array.from({length: MAX_OFFICE_TEAM_COUNT + 1}, (_, teams) => {
    if (!teams) return 0;
    if (kind !== "campus-empty") return Math.min(maxPeopleForOfficeMap(kind), teams * teamPeopleLimit(kind), 1490 - 2 * teams);
    let desks = teamPeopleLimit(kind);
    while(desks >= MIN_OFFICE_TEAM_PEOPLE && !campusTeamZonesFit(teams,desks)) desks--;
    return desks >= MIN_OFFICE_TEAM_PEOPLE ? teams * desks : 0;
  });
}
const capacities = teamCapacities;
export const minimumTeamCount = (people: number, kind: NewOfficeMapKind) => capacities(kind).findIndex(max => max >= people);

/** Rounding up can make a count fail even when another count fits. Prefer the
 * closest fit to one team per sixteen people, retaining the input if none fit. */
function suggestedTeams(people: number, kind: NewOfficeMapKind): number {
  if (!Number.isInteger(people) || people < 1) return 1;
  const preferred = Math.min(MAX_OFFICE_TEAM_COUNT, Math.ceil(people / SUGGESTED_TEAM_PEOPLE_COUNT));
  const limits = capacities(kind);
  if ((limits[preferred] ?? 0) >= people) return preferred;
  let closest = preferred, distance = Infinity;
  limits.forEach((max, teams) => {
    if (people <= max && Math.abs(teams - preferred) < distance) {
      closest = teams;
      distance = Math.abs(teams - preferred);
    }
  });
  return closest;
}
export const teamsNeeded = (people: number) => suggestedTeams(people, "village");

/** Keep an unsupported choice visible until the owner accepts a fitting count. */
export function teamCorrection(people: number, chosen: number, kind: NewOfficeMapKind, say = sayNow) {
  const limits = capacities(kind), least = minimumTeamCount(people, kind);
  if (least < 0) return { problem: say("create.noTeamsFit", { teams: limits.length - 1, people: Math.max(...limits) }), teams: null };
  const teams = suggestedTeams(people, kind);
  if (!Number.isInteger(chosen) || chosen < least)
    return { problem: say("create.tooFewTeams", { people, teams: least, most: teamPeopleLimit(kind) }), teams };
  const most = Math.min(kind === "campus-empty" ? Infinity : people, limits.reduce((last, max, count) => max >= people ? count : last, least));
  if (chosen > most) return { problem: say("create.tooManyTeams", { teams: most }), teams: most };
  return { problem: say("create.adjustTeams", { people, teams }), teams };
}

/** The number that the person chose stays as long as it is enough for the people; otherwise the number is found by itself again. */
export const keptTeamCount = (people: number, chosen: number | null, kind: NewOfficeMapKind = "village") => chosen !== null && !Number.isNaN(desksPerTeam(people, chosen, kind)) ? chosen : null;

/** A map choice preserves entered teams so unsupported sizes can show the existing correction help. */
export function officeCreationCounts(people: number, chosen: number | null, kind: NewOfficeMapKind) {
  const teams = chosen ?? suggestedTeams(people, kind), desks = desksPerTeam(people, teams, kind);
  const valid = peopleCountFits(people, maxPeopleForOfficeMap(kind)) && (kind === "campus-empty" || teams <= people) && Number.isFinite(desks) && people <= (capacities(kind)[teams] ?? 0);
  const paired = valid && kind === "village";
  return { teams, desks, valid, paired };
}

/** Furnished maps need at least one member in every team and space for shared rooms. */
export function officeTeamCount(people: number, chosen: number | null, kind: NewOfficeMapKind): number {
  const teams = chosen ?? teamsNeeded(people);
  if (kind === "campus-empty" || !Number.isInteger(people) || people <= 0) return teams;
  return Math.min(teams, people, kind === "town" ? townTeamLimit(people) : residentialVillageTeamLimit(people));
}

/** `language`: the places of a village get their names in it, and keep them. The names of a space campus are translated when they are shown (places/campusNames.ts). */
export type NewOfficeInputs = { kind: NewOfficeMapKind; people: number; teamNames: readonly string[]; seed: number; language: VillageLanguage; disabledActivityAssets?: readonly string[] };
export function newOfficeMap({ kind, people, teamNames, seed, language, disabledActivityAssets = [] }: NewOfficeInputs): RoomLayout {
  const teamCount = teamNames.length, say = sayer(language);
  const { desks: peoplePerTeam, valid } = officeCreationCounts(people, teamCount, kind);
  if (Number.isNaN(peoplePerTeam)) throw new Error(say("create.teamTooLarge", { most: teamPeopleLimit(kind) }));
  if (!valid) {
    const correction = teamCorrection(people, teamCount, kind, say);
    if (kind === "village" && correction.teams === null) throw new Error(say("create.villageTooLarge"));
    throw new Error(correction.problem);
  }
  const sports = (layout: RoomLayout) => addTemplateSports(layout, asset => !disabledActivityAssets.includes(asset));
  if (kind === "village") {
    const variant = villageVariantForOffice(people, teamCount);
    return sports(generateResidentialVillage({ totalPeople: people, teamCount, peoplePerTeam, teamNames, seed, language, ...(variant ? { variant } : {}) }).layout);
  }
  if (kind === "town") return sports(generateGardenTown({ totalPeople: people, teamCount, peoplePerTeam, teamNames, seed, language }).layout);
  return sports(createCampusOfficeDraft({ totalPeople: teamCount * peoplePerTeam, peoplePerTeam, teamCount, teamNames: [...teamNames], seed }, "empty").layout);
}
