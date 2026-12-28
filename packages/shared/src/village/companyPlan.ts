import { tenTeamPublicBuildings } from "./tenTeams/publicRooms.js";
import { TEAM_ROOMS_VARIANT, teamRoomsForSize, villageVariantForOffice, type VillageVariant } from "./tenTeams/definition.js";
import type { HouseDesign } from "./designTypes.js";
import { bayOf } from "./houses/forms.js";
import { HOUSE_DESIGNS } from "./houses/index.js";
import { seededPick, type SeededPick } from "./seededPick.js";
import { sharedBuildings } from "./sharedBuildings.js";
import { planVillage, type VillagePlan } from "./villagePlan.js";

/** The land of a company, and which house each team gets, counted from 0 in reading order. */
export type CompanyPlan = {
  variant: VillageVariant | undefined;
  plan: VillagePlan; buildings: ReturnType<typeof sharedBuildings>; pick: SeededPick;
  /** When all designs have had their turn they come again: `round` counts how often. */
  houseOf(team: number): { design: HouseDesign; round: number };
};
export function planCompany({ teamCount, peoplePerTeam, seed, variant: requested }: { teamCount: number; peoplePerTeam: number; seed: number; variant?: VillageVariant }): CompanyPlan {
  const variant = requested === TEAM_ROOMS_VARIANT
    ? teamRoomsForSize(teamCount, peoplePerTeam)
    : villageVariantForOffice(teamCount * peoplePerTeam, teamCount);
  if (requested !== undefined && requested !== variant) throw new RangeError("Incompatible village variant. The ten-team preset requires exactly ten teams of fourteen people.");
  const pick = seededPick(seed), first = pick.number() * HOUSE_DESIGNS.length | 0, buildings = variant ? tenTeamPublicBuildings(sharedBuildings(teamCount * peoplePerTeam)) : sharedBuildings(teamCount * peoplePerTeam);
  const houseOf = (team: number) => ({ design: HOUSE_DESIGNS[(first + team) % HOUSE_DESIGNS.length]!, round: Math.floor(team / HOUSE_DESIGNS.length) });
  // Houses whose corner stands out in the north need more ground there.
  const bays = (team: number) => { const { design: { looks }, round } = houseOf(team); return bayOf(looks[round % looks.length]!.form, peoplePerTeam); };
  return { variant, plan: planVillage({ teamCount, peoplePerTeam, seed, variant, bays, sharedWidths: buildings.map(({ width }) => width) }), buildings, pick, houseOf };
}
