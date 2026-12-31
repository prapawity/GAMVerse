import { CAST, ORIGINAL_HEROES, SUPPLIED_HEROES } from "@gammyverse/shared";

// Uploaded models use file names. Presets use roster names or the legacy labels below.
const NAMES = ["Ava", "Ben", "Cleo", "Dev", "Eli", "Fay", "Gus", "Hana", "Ivo", "Jun", "Kai", "Lena", "Milo", "Nia", "Omar", "Pia",
  "Quin", "Rae", "Sol", "Tess", "Uma", "Vic", "Wren", "Xia", "Yuri", "Zoe"] as const;
const THEMED_LABELS: Record<string, string> = {
  "character-zombie-matt": "Matt · Survivor", "character-kaykit-barbarian": "Barbarian", "character-kaykit-knight": "Knight",
  "character-kaykit-mage": "Mage", "character-kaykit-ranger": "Ranger", "character-kaykit-rogue": "Rogue", "character-kaykit-rogue-hooded": "Rogue · Hooded",
};
const titleCase = (text: string) => text.replaceAll("-", " ").replace(/\b[a-z]/g, (letter) => letter.toUpperCase());

export function characterLabel(id: string, index = 0): string {
  const member = SUPPLIED_HEROES[id] ?? ORIGINAL_HEROES[id] ?? CAST[id];
  if (member) return member.name;
  if (THEMED_LABELS[id]) return THEMED_LABELS[id]!;
  const pm = /^character-pm-(.+)$/.exec(id);
  if (pm) return titleCase(pm[1]!);
  return NAMES[index % NAMES.length] ?? titleCase(id.replace(/^character-/, ""));
}
