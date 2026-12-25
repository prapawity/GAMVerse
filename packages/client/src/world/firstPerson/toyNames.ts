import { KENNEY_BLASTER_IDS, type KenneyBlasterId } from "@gammyverse/shared";

// What lies in the toy box, in the order it is shown: things that look harmless first, blasters last. The stored names
// come from films and series that not everybody knows, so here every toy says what one sees.

type Words = { readonly th: string; readonly en: string };
const PLAIN: readonly (readonly [id: string, name: Words])[] = [
  ["weapon-staff", { th: "ไม้เท้า", en: "Walking staff" }],
  ["weapon-saber-blue", { th: "แท่งไฟ สีฟ้า", en: "Light stick, blue" }],
  ["weapon-saber-violet", { th: "แท่งไฟ สีม่วง", en: "Light stick, violet" }],
  ["weapon-saber-red", { th: "แท่งไฟ สีแดง", en: "Light stick, red" }],
  ["weapon-bow", { th: "ธนูของเล่น", en: "Toy bow" }],
  ["weapon-club", { th: "กระบองนุ่ม", en: "Soft club" }],
  ["weapon-halberd", { th: "ไม้ขบวนแห่ สีเงิน", en: "Parade staff, silver" }],
  ["weapon-murakumogiri", { th: "ไม้ขบวนแห่ หัวกว้าง", en: "Parade staff, wide" }],
  ["weapon-wado", { th: "ดาบของเล่น สีขาว", en: "Play sword, white" }],
  ["weapon-tanjiro", { th: "ดาบของเล่น สีฟ้าอ่อน", en: "Play sword, light blue" }],
  ["weapon-giyu", { th: "ดาบของเล่น สีน้ำเงิน", en: "Play sword, blue" }],
  ["weapon-zenitsu", { th: "ดาบของเล่น สีเหลือง", en: "Play sword, yellow" }],
  ["weapon-rengoku", { th: "ดาบของเล่น สีส้ม", en: "Play sword, orange" }],
  ["weapon-sandai", { th: "ดาบของเล่น สีแดง", en: "Play sword, red" }],
  ["weapon-enma", { th: "ดาบของเล่น สีม่วง", en: "Play sword, violet" }],
  ["weapon-shusui", { th: "ดาบของเล่น สีม่วงเข้ม", en: "Play sword, dark violet" }],
  ["weapon-gryphon", { th: "ดาบของเล่น สีน้ำตาล", en: "Play sword, brown" }],
  ["weapon-inosuke", { th: "ดาบของเล่น สีเทา", en: "Play sword, grey" }],
  ["weapon-kikoku", { th: "ดาบของเล่น แบบยาว", en: "Play sword, long" }],
  ["weapon-yoru", { th: "ดาบของเล่น แบบใหญ่", en: "Play sword, large" }],
];
const BLASTER_SIZES: readonly Words[] = [{ th: "เล็ก", en: "small" }, { th: "กลาง", en: "middle" }, { th: "ยาว", en: "long" }, { th: "กลม", en: "round" }, { th: "ใหญ่", en: "large" }, { th: "กว้าง", en: "wide" }];
const BLASTER_COLOURS: readonly Words[] = [{ th: "ส้ม", en: "orange" }, { th: "ฟ้า", en: "blue" }, { th: "เขียว", en: "green" }, { th: "ม่วง", en: "violet" }, { th: "แดง", en: "red" }, { th: "เหลือง", en: "yellow" }];
const OTHER: Words = { th: "แบบอื่น", en: "other" }, UNKNOWN: Words = { th: "ของเล่นอีกชิ้น", en: "Another toy" };
/** Blasters come in threes of one shape. Their colours alternate between the first and the second half of the list. */
function blasterName(index: number): Words {
  const shape = Math.floor(index / 3), size = BLASTER_SIZES[shape] ?? OTHER, colour = BLASTER_COLOURS[(shape % 2) * 3 + (index % 3)]!;
  return { th: `ปืนโฟม ${size.th} สี${colour.th}`, en: `Foam blaster, ${size.en}, ${colour.en}` };
}

export type ToyCard = { id: KenneyBlasterId; name: Words };
export const TOYS: readonly ToyCard[] = (() => {
  const known = new Map(PLAIN), blasters = KENNEY_BLASTER_IDS.filter((id) => id.startsWith("blaster-")), others = KENNEY_BLASTER_IDS.filter((id) => !id.startsWith("blaster-")), order = PLAIN.map(([id]) => id);
  const place = (id: string) => { const at = order.indexOf(id); return at < 0 ? order.length : at; };
  return [...[...others].sort((a, b) => place(a) - place(b)).map((id) => ({ id, name: known.get(id) ?? UNKNOWN })), ...blasters.map((id, i) => ({ id, name: blasterName(i) }))];
})();
