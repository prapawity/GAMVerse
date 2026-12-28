/** Palette and timing shared by the original heroes' 2D and 3D signature effects. */
export const ORIGINAL_SIGNATURE_DURATION_S = 3;
const GUILDS = ["cinder", "zephyr", "vesper", "umbra", "prism", "rill", "forge", "pulse", "aerie"] as const;
export const ORIGINAL_SIGNATURE_COLOURS = ["#ff9c52", "#89e6da", "#c1a2ff", "#72d2b3", "#f4aaff", "#77d8ef", "#ffc379", "#ff87b8", "#c9eaff"] as const;
export function originalHeroStyle(id: string | undefined): { guild: number; variant: number; colour: string } | undefined {
  const match = /^character-original-([a-z]+)-(0[1-9]|10)$/.exec(id ?? "");
  if (!match) return;
  const guild = GUILDS.indexOf(match[1] as typeof GUILDS[number]);
  if (guild < 0) return;
  return { guild, variant: Number(match[2]) - 1, colour: ORIGINAL_SIGNATURE_COLOURS[guild]! };
}
