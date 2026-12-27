import type { Words } from "../words";

/** Furnishing a room. */
export const FURNISH = {
  "furnish.title": { th: "ตกแต่งห้อง", en: "Furnish room" },
  "furnish.choose": { th: "เลือกสิ่งของ", en: "Select object" },
  "furnish.find": { th: "ค้นหาสิ่งของ", en: "Search objects" },
  "furnish.turn": { th: "หมุน", en: "Rotate" },
  "furnish.nextColour": { th: "เปลี่ยนสี", en: "Next colour" },
  "furnish.colours": { th: "มี {count} สี", en: { one: "{count} colour", other: "{count} colours" } },
  "furnish.oneMore": { th: "ทำสำเนา", en: "Duplicate" },
  "furnish.delete": { th: "ลบออก", en: "Delete" },
  "furnish.deleted": { th: "ลบ {name} แล้ว", en: "{name} deleted" },
  "furnish.save": { th: "บันทึกห้อง", en: "Save room" },
  "furnish.notSaved": { th: "ยังไม่บันทึกการแก้ไขห้อง", en: "Room changes are not saved" },
} as const satisfies Record<string, Words>;
