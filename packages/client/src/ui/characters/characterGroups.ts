import { SUPPLIED_GUILDS, CAST_GUILDS, ORIGINAL_HERO_GUILDS, KENNEY_CHARACTER_IDS, type KenneyCharacterId } from "@gammyverse/shared";

type CharacterGroup = { label: string; ids: readonly KenneyCharacterId[] };
const GROUPS: readonly CharacterGroup[] = [...SUPPLIED_GUILDS, ...CAST_GUILDS, ...ORIGINAL_HERO_GUILDS].map(([label, members]) => ({ label, ids: Object.keys(members) as KenneyCharacterId[] }));

/** Existing other selections remain reachable without showing all retired presets. */
export function characterGroups(currentCharacterId: string | null): readonly CharacterGroup[] {
  if (!currentCharacterId || GROUPS.some(group => group.ids.some(id => id === currentCharacterId)) || !(KENNEY_CHARACTER_IDS as readonly string[]).includes(currentCharacterId)) return GROUPS;
  return [...GROUPS, { label: "Current character", ids: [currentCharacterId as KenneyCharacterId] }];
}
