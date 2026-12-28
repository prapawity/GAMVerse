import { MAX_TEAM_PEOPLE, officeDesksPerTeam } from "../villageMeasures.js";

/** Only the original preset has its own transfer history and fixed five-row plan. */
export const TEN_TEAM_VILLAGE_VARIANT = "ten-teams-fourteen";
export const TEAM_ROOMS_VARIANT = "team-rooms";
export type VillageVariant = typeof TEN_TEAM_VILLAGE_VARIANT | typeof TEAM_ROOMS_VARIANT;
export const TEN_TEAM_COUNT = 10;
export const TEN_TEAM_PEOPLE = 14;
export const TEAM_MEETING_WIDTH_M = 10;
export const COMPOUND_PASSAGE_M = 3;

/** Ordinary moves use the standard paired rooms even for ten teams of fourteen. */
export function teamRoomsForSize(teamCount: number, peoplePerTeam: number): typeof TEAM_ROOMS_VARIANT | undefined {
  if (!Number.isSafeInteger(teamCount) || teamCount < 1) return;
  if (Number.isInteger(peoplePerTeam) && peoplePerTeam >= TEN_TEAM_PEOPLE && peoplePerTeam <= MAX_TEAM_PEOPLE) return TEAM_ROOMS_VARIANT;
}

/** The form gives each team the same number of desks, including any spare desks. */
export function villageVariantForOffice(totalPeople: number, teamCount: number): VillageVariant | undefined {
  const peoplePerTeam = officeDesksPerTeam(totalPeople, teamCount);
  return teamCount === TEN_TEAM_COUNT && peoplePerTeam === TEN_TEAM_PEOPLE ? TEN_TEAM_VILLAGE_VARIANT : teamRoomsForSize(teamCount, peoplePerTeam);
}
export const villageTeamNumber = (number: number): string => String(number).padStart(2, "0");
