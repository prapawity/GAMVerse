import type { Words } from "../words";

/** Furnishing a room. */
export const FURNISH = {
  "furnish.title": { th: "แต่งห้อง", en: "Furnish a room" },
  "furnish.choose": { th: "เลือกของ", en: "Choose" },
  "furnish.change": { th: "แก้ชิ้นนี้", en: "Change it" },
  "furnish.find": { th: "หาของ", en: "Find a thing" },
  "furnish.allKinds": { th: "ทุกหมวด", en: "All kinds" },
  "furnish.readySets": { th: "จัดให้ทั้งชุด", en: "Ready sets" },
  "furnish.putHere": { th: "วางตรงนี้", en: "Put it here" },
  "furnish.turn": { th: "หมุน", en: "Turn" },
  "furnish.oneMore": { th: "อีกชิ้น", en: "One more" },
  "furnish.delete": { th: "ลบออก", en: "Delete" },
  "furnish.deleted": { th: "ลบ{name}แล้ว", en: "{name} is deleted" },
  "furnish.save": { th: "บันทึกห้อง", en: "Save the room" },
  "furnish.notSaved": { th: "ห้องนี้ยังไม่ได้บันทึก", en: "The room is not saved yet" },
  "furnish.keepGoing": { th: "แต่งต่อ", en: "Keep going" },
  "furnish.doNotKeep": { th: "ไม่เก็บ", en: "Do not keep" },
} as const satisfies Record<string, Words>;
