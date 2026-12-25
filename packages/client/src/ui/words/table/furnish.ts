import type { Words } from "../words";

/** Furnishing a room. */
export const FURNISH = {
  "furnish.title": { th: "แต่งห้อง", en: "Furnish a room" },
  "furnish.choose": { th: "เลือกของ", en: "Choose" },
  "furnish.find": { th: "หาของ", en: "Find a thing" },
  "furnish.turn": { th: "หมุน", en: "Turn" },
  "furnish.nextColour": { th: "เปลี่ยนสี", en: "Next colour" },
  "furnish.colours": { th: "มี {count} สี", en: { one: "{count} colour", other: "{count} colours" } },
  "furnish.oneMore": { th: "อีกชิ้น", en: "One more" },
  "furnish.delete": { th: "ลบออก", en: "Delete" },
  "furnish.deleted": { th: "ลบ {name} แล้ว", en: "{name} is deleted" },
  "furnish.save": { th: "บันทึกห้อง", en: "Save the room" },
  "furnish.notSaved": { th: "ห้องนี้ยังไม่ได้บันทึก", en: "The room is not saved yet" },
} as const satisfies Record<string, Words>;
