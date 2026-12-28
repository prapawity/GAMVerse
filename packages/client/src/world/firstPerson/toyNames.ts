import { KENNEY_BLASTER_IDS, type KenneyBlasterId } from "@gammyverse/shared";

// What lies in the toy box, in the order it is shown: things that look harmless first, blasters last. The stored names
// come from films and series that not everybody knows, so here every toy says what one sees.

type Words = { readonly th: string; readonly en: string };
const PLAIN: readonly (readonly [id: string, name: Words])[] = [
  ["weapon-staff", { th: "ไม้เท้า", en: "Walking staff" }],
  ["weapon-saber-blue", { th: "แท่งไฟ สีฟ้า", en: "Light stick, blue" }],
  ["weapon-saber-violet", { th: "แท่งไฟ สีม่วง", en: "Light stick, violet" }],
  ["weapon-saber-red", { th: "แท่งไฟ สีแดง", en: "Light stick, red" }],
  ["weapon-bow", { th: "ธนู", en: "Bow" }],
  ["weapon-club", { th: "กระบองนุ่ม", en: "Soft club" }],
  ["weapon-halberd", { th: "ไม้ขบวนแห่ สีเงิน", en: "Parade staff, silver" }],
  ["weapon-murakumogiri", { th: "ไม้ขบวนแห่ หัวกว้าง", en: "Parade staff, wide" }],
  ["weapon-wado", { th: "ดาบสีขาว", en: "Sword, white" }],
  ["weapon-tanjiro", { th: "ดาบสีฟ้าอ่อน", en: "Sword, light blue" }],
  ["weapon-giyu", { th: "ดาบสีน้ำเงิน", en: "Sword, blue" }],
  ["weapon-zenitsu", { th: "ดาบสีเหลือง", en: "Sword, yellow" }],
  ["weapon-rengoku", { th: "ดาบสีส้ม", en: "Sword, orange" }],
  ["weapon-sandai", { th: "ดาบสีแดง", en: "Sword, red" }],
  ["weapon-enma", { th: "ดาบสีม่วง", en: "Sword, violet" }],
  ["weapon-shusui", { th: "ดาบสีม่วงเข้ม", en: "Sword, dark violet" }],
  ["weapon-gryphon", { th: "ดาบสีน้ำตาล", en: "Sword, brown" }],
  ["weapon-inosuke", { th: "ดาบสีเทา", en: "Sword, grey" }],
  ["weapon-kikoku", { th: "ดาบแบบยาว", en: "Sword, long" }],
  ["weapon-yoru", { th: "ดาบแบบใหญ่", en: "Sword, large" }],
];
const BLASTER_SIZES: readonly Words[] = [{ th: "เล็ก", en: "small" }, { th: "กลาง", en: "middle" }, { th: "ยาว", en: "long" }, { th: "กลม", en: "round" }, { th: "ใหญ่", en: "large" }, { th: "กว้าง", en: "wide" }];
const BLASTER_COLOURS: readonly Words[] = [{ th: "ส้ม", en: "orange" }, { th: "ฟ้า", en: "blue" }, { th: "เขียว", en: "green" }, { th: "ม่วง", en: "violet" }, { th: "แดง", en: "red" }, { th: "เหลือง", en: "yellow" }];
const OTHER: Words = { th: "แบบอื่น", en: "other" }, UNKNOWN: Words = { th: "อาวุธอื่น", en: "Other weapon" };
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
