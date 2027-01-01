import { SUPPLIED_GUILDS, CAST_GUILDS, ORIGINAL_HERO_GUILDS, KENNEY_CHARACTER_IDS, type KenneyCharacterId } from "@gammyverse/shared";

type CharacterGroup = { label: string; ids: readonly KenneyCharacterId[] };
// Retire presets by stable id so guild order and future additions cannot change the selection.
const retired = new Set([
  "anime-zoro","anime-robin","anime-franky",
  "anime-sakura","anime-minato","anime-jiraiya",
  "anime-sukuna","anime-yuta","anime-toji",
  "anime-byakuya","anime-aizen","anime-yoruichi",
  "anime-nezuko","anime-giyu","anime-muichiro",
  "anime-saitama","anime-mumen-rider","anime-bang",
  "aot-armin","aot-erwin","aot-female-titan",
  "anime-krillin","anime-trunks","anime-android-18",
  "original-cinder-02","original-cinder-05","original-cinder-10",
  "original-zephyr-04","original-zephyr-06","original-zephyr-09",
  "original-vesper-01","original-vesper-03","original-vesper-08",
  "original-umbra-05","original-umbra-07","original-umbra-09",
  "original-prism-02","original-prism-04","original-prism-08",
  "original-rill-01","original-rill-06","original-rill-10",
  "original-forge-03","original-forge-05","original-forge-07",
  "original-pulse-02","original-pulse-04","original-pulse-09",
  "original-aerie-03","original-aerie-06","original-aerie-10",
].map(key => "character-" + key));

const GROUPS: readonly CharacterGroup[] = [...SUPPLIED_GUILDS, ...CAST_GUILDS, ...ORIGINAL_HERO_GUILDS]
  .map(([label, members]) => ({ label, ids: Object.keys(members).filter(id => !retired.has(id)) as KenneyCharacterId[] }));

/** Existing other selections remain reachable without showing all retired presets. */
export function characterGroups(currentCharacterId: string | null): readonly CharacterGroup[] {
  if (!currentCharacterId || GROUPS.some(group => group.ids.some(id => id === currentCharacterId)) || !(KENNEY_CHARACTER_IDS as readonly string[]).includes(currentCharacterId)) return GROUPS;
  return [...GROUPS, { label: "Current character", ids: [currentCharacterId as KenneyCharacterId] }];
}
