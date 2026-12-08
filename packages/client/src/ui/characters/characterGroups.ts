import { KENNEY_CHARACTER_IDS, type KenneyCharacterId } from "@gammyverse/shared";

type CharacterGroup = { label: string; ids: readonly KenneyCharacterId[] };
const GROUPS: readonly CharacterGroup[] = [
  { label: "One Piece", ids: ["character-hero-rocco", "character-anime-zoro", "character-anime-nami", "character-anime-sanji", "character-anime-robin", "character-anime-usopp", "character-anime-chopper", "character-anime-franky", "character-anime-brook", "character-anime-jinbe"] },
  { label: "Naruto", ids: ["character-hero-kaze", "character-anime-sasuke", "character-anime-sakura", "character-anime-kakashi", "character-anime-hinata", "character-anime-itachi", "character-anime-gaara", "character-anime-minato", "character-anime-jiraiya", "character-anime-rock-lee"] },
  { label: "Jujutsu Kaisen", ids: ["character-hero-sora", "character-anime-sukuna", "character-anime-yuji", "character-anime-megumi", "character-anime-nobara", "character-anime-yuta", "character-anime-maki", "character-anime-nanami", "character-anime-toji", "character-anime-mahito"] },
  { label: "Bleach", ids: ["character-hero-ren", "character-anime-rukia", "character-anime-byakuya", "character-anime-renji", "character-anime-toshiro", "character-anime-kenpachi", "character-anime-uryu", "character-anime-orihime", "character-anime-aizen", "character-anime-yoruichi"] },
  { label: "Demon Slayer", ids: ["character-anime-tanjiro", "character-anime-nezuko", "character-anime-zenitsu", "character-anime-inosuke", "character-anime-rengoku", "character-anime-giyu", "character-anime-shinobu", "character-anime-mitsuri", "character-anime-tengen", "character-anime-muichiro"] },
  { label: "One Punch Man", ids: ["character-anime-saitama", "character-anime-genos", "character-anime-tatsumaki", "character-anime-fubuki", "character-anime-king", "character-anime-garou", "character-anime-mumen-rider", "character-anime-speed-o-sound-sonic", "character-anime-bang", "character-anime-atomic-samurai"] },
  { label: "Attack on Titan", ids: ["character-aot-eren", "character-aot-mikasa", "character-aot-armin", "character-aot-levi", "character-aot-erwin", "character-aot-hange", "character-aot-attack-titan", "character-aot-colossal-titan", "character-aot-armored-titan", "character-aot-female-titan"] },
  { label: "Dragon Ball", ids: ["character-anime-goku", "character-anime-vegeta", "character-anime-gohan", "character-anime-piccolo", "character-anime-krillin", "character-anime-trunks", "character-anime-bulma", "character-anime-frieza", "character-anime-android-18", "character-anime-cell"] },
];

/** Existing non-anime selections remain reachable without showing all retired presets. */
export function characterGroups(currentCharacterId: string | null): readonly CharacterGroup[] {
  if (!currentCharacterId || GROUPS.some(group => group.ids.some(id => id === currentCharacterId)) || !(KENNEY_CHARACTER_IDS as readonly string[]).includes(currentCharacterId)) return GROUPS;
  return [...GROUPS, { label: "Current character", ids: [currentCharacterId as KenneyCharacterId] }];
}
