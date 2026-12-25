import { KENNEY_BLASTER_IDS, type KenneyBlasterId } from "@gammyverse/shared";

// What lies in the toy box, in the order it is shown: things that look harmless first, blasters last. The stored names
// come from films and series that not everybody knows, so here every toy says what one sees.

const PLAIN: readonly (readonly [string, string])[] = [
  ["weapon-staff", "Walking staff"], ["weapon-saber-blue", "Light stick, blue"], ["weapon-saber-violet", "Light stick, violet"], ["weapon-saber-red", "Light stick, red"],
  ["weapon-bow", "Toy bow"], ["weapon-club", "Soft club"], ["weapon-halberd", "Parade staff, silver"], ["weapon-murakumogiri", "Parade staff, wide"],
  ["weapon-wado", "Play sword, white"], ["weapon-tanjiro", "Play sword, light blue"], ["weapon-giyu", "Play sword, blue"], ["weapon-zenitsu", "Play sword, yellow"], ["weapon-rengoku", "Play sword, orange"], ["weapon-sandai", "Play sword, red"],
  ["weapon-enma", "Play sword, violet"], ["weapon-shusui", "Play sword, dark violet"], ["weapon-gryphon", "Play sword, brown"], ["weapon-inosuke", "Play sword, grey"], ["weapon-kikoku", "Play sword, long"], ["weapon-yoru", "Play sword, large"],
];
const BLASTER_SIZES = ["small", "middle", "long", "round", "large", "wide"] as const, BLASTER_COLOURS = ["orange", "blue", "green", "violet", "red", "yellow"] as const;
/** Blasters come in threes of one shape. Their colours alternate between the first and the second half of the list. */
const blasterName = (index: number) => { const shape = Math.floor(index / 3); return `Foam blaster, ${BLASTER_SIZES[shape] ?? "other"}, ${BLASTER_COLOURS[(shape % 2) * 3 + (index % 3)]}`; };

export type ToyCard = { id: KenneyBlasterId; name: string };
export const TOYS: readonly ToyCard[] = (() => {
  const known = new Map(PLAIN), blasters = KENNEY_BLASTER_IDS.filter((id) => id.startsWith("blaster-")), others = KENNEY_BLASTER_IDS.filter((id) => !id.startsWith("blaster-")), order = PLAIN.map(([id]) => id);
  const place = (id: string) => { const at = order.indexOf(id); return at < 0 ? order.length : at; };
  return [...[...others].sort((a, b) => place(a) - place(b)).map((id) => ({ id, name: known.get(id) ?? "Another toy" })), ...blasters.map((id, i) => ({ id, name: blasterName(i) }))];
})();
