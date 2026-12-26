/** An explicit choice: existing villages keep their original arrangement. */
export const TEN_TEAM_VILLAGE_VARIANT = "ten-teams-fourteen";
export type VillageVariant = typeof TEN_TEAM_VILLAGE_VARIANT;
export const TEN_TEAM_COUNT = 10;
export const TEN_TEAM_PEOPLE = 14;
export const TEAM_MEETING_WIDTH_M = 10;
export const TEAM_MEETING_DEPTH_M = 14;
export const COMPOUND_PASSAGE_M = 3;

export function villageVariantForOffice(totalPeople: number, teamCount: number): VillageVariant | undefined {
  return totalPeople === TEN_TEAM_COUNT * TEN_TEAM_PEOPLE && teamCount === TEN_TEAM_COUNT ? TEN_TEAM_VILLAGE_VARIANT : undefined;
}
export const villageTeamNumber = (number: number): string => String(number).padStart(2, "0");
