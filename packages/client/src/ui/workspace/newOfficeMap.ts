import {
  CAMPUS_MAX_TEAM_PEOPLE, MAX_TEAM_PEOPLE, MIN_OFFICE_TEAM_PEOPLE, SUGGESTED_TEAM_PEOPLE_COUNT,
  campusTeamZonesFit, createCampusOfficeDraft, generateVillage, isTerrainTooDetailed,
  newVillageZonesFit, officeDesksPerTeam, villagePartsFit, type RoomLayout, type VillageLanguage,
} from "@gammyverse/shared";
import { sayNow } from "../words/sayNow";
import { sayer, type PlainKey, type WordKey } from "../words/words";
import { MAX_OFFICE_TEAM_COUNT } from "./teamNames";

/** The maps a new office can start with, the recommended one first. */
export const NEW_OFFICE_MAPS = {
  village: { word: "create.village", help: "create.villageHelp" },
  campus: { word: "create.campus", help: "create.campusHelp" },
  "campus-empty": { word: "create.empty", help: "create.emptyHelp" },
} as const satisfies Record<string, { word: PlainKey; help: WordKey }>;
export type NewOfficeMapKind = keyof typeof NEW_OFFICE_MAPS;

export const PEOPLE_MIN_COUNT = 1, PEOPLE_MAX_COUNT = 4_000;
export const peopleCountFits = (people: number) => Number.isInteger(people) && people >= PEOPLE_MIN_COUNT && people <= PEOPLE_MAX_COUNT;
/** What somebody typed for a count. NaN while it is empty or no whole number, so that it never counts as 0. */
export const wholeNumber = (text: string): number => /^\d+$/.test(text.trim()) ? Number(text.trim()) : Number.NaN;
export { SUGGESTED_TEAM_PEOPLE_COUNT };
export const teamPeopleLimit = (kind: NewOfficeMapKind) => kind === "village" ? MAX_TEAM_PEOPLE : CAMPUS_MAX_TEAM_PEOPLE;

export function desksPerTeam(people: number, teams: number, kind: NewOfficeMapKind = "village"): number {
  return officeDesksPerTeam(people, teams, teamPeopleLimit(kind));
}

/** Each additional team needs at least the same rooms. Compute the largest
 * possible headcount for each team count once, without generating a map. */
function teamCapacities(kind: NewOfficeMapKind) {
  const fits = kind === "village" ? newVillageZonesFit : campusTeamZonesFit;
  const peopleByTeams = [0];
  let desks = teamPeopleLimit(kind);
  for (let teams = 1; teams <= MAX_OFFICE_TEAM_COUNT; teams++) {
    while (desks >= MIN_OFFICE_TEAM_PEOPLE && !fits(teams, desks)) desks--;
    if (desks < MIN_OFFICE_TEAM_PEOPLE) break;
    peopleByTeams.push(teams * desks);
  }
  return peopleByTeams;
}
const village = teamCapacities("village"), campus = teamCapacities("campus");
const capacities = (kind: NewOfficeMapKind) => kind === "village" ? village : campus;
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
  const most = limits.reduce((last, max, count) => max >= people ? count : last, least);
  if (chosen > most) return { problem: say("create.tooManyTeams", { teams: most }), teams: most };
  return { problem: say("create.adjustTeams", { people, teams }), teams };
}

/** The number that the person chose stays as long as it is enough for the people; otherwise the number is found by itself again. */
export const keptTeamCount = (people: number, chosen: number | null, kind: NewOfficeMapKind = "village") => chosen !== null && !Number.isNaN(desksPerTeam(people, chosen, kind)) ? chosen : null;

/** A map choice preserves entered teams so unsupported sizes can show the existing correction help. */
export function officeCreationCounts(people: number, chosen: number | null, kind: NewOfficeMapKind) {
  const teams = chosen ?? suggestedTeams(people, kind), desks = desksPerTeam(people, teams, kind);
  const valid = peopleCountFits(people) && Number.isFinite(desks) && people <= (capacities(kind)[teams] ?? 0);
  const paired = valid && kind === "village";
  return { teams, desks, valid, paired };
}

/** `language`: the places of a village get their names in it, and keep them. The names of a space campus are translated when they are shown (places/campusNames.ts). */
export type NewOfficeInputs = { kind: NewOfficeMapKind; people: number; teamNames: readonly string[]; seed: number; language: VillageLanguage };
export function newOfficeMap({ kind, people, teamNames, seed, language }: NewOfficeInputs): RoomLayout {
  const teamCount = teamNames.length, say = sayer(language);
  const { desks: peoplePerTeam, valid } = officeCreationCounts(people, teamCount, kind);
  if (Number.isNaN(peoplePerTeam)) throw new Error(say("create.teamTooLarge", { most: teamPeopleLimit(kind) }));
  if (!valid) {
    const correction = teamCorrection(people, teamCount, kind, say);
    if (kind === "village" && correction.teams === null) throw new Error(say("create.villageTooLarge"));
    throw new Error(correction.problem);
  }
  if (kind === "village") {
    const { layout } = generateVillage({ teamCount, peoplePerTeam, teamNames, seed, language });
    if (!villagePartsFit(layout) || isTerrainTooDetailed(layout)) throw new Error(say("create.villageTooLarge"));
    return layout;
  }
  return createCampusOfficeDraft({ totalPeople: teamCount * peoplePerTeam, peoplePerTeam, teamCount, teamNames: [...teamNames], seed }, kind === "campus" ? "furnished" : "empty").layout;
}
