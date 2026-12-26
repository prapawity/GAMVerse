import type { Words } from "../words";

/** Running the office, and inviting people. */
export const OFFICE = {
  "office.run": { th: "ดูแลออฟฟิศ", en: "Run the office" },
  "office.members": { th: "สมาชิกและคำเชิญ", en: "Members and invitations" },
  "office.desks": { th: "จัดโต๊ะให้คน", en: "Give people desks" },
  "office.map": { th: "แก้แผนที่ ห้อง และประตู (3D)", en: "Edit map, rooms and doors (3D)" },
  "office.name": { th: "ชื่อออฟฟิศ", en: "Name of the office" },
  "office.speakToAll": { th: "พูดให้ทุกคนฟัง", en: "Speak to everybody" },
  "office.delete": { th: "ลบออฟฟิศนี้", en: "Delete this office" },
  "office.system": { th: "ดูแลทั้งระบบ", en: "Look after the system" },
  "invite.title": { th: "ชวนคนเข้ามา", en: "Invite people" },
  "invite.once": { th: "คนเดียว ครั้งเดียว", en: "Once, for one person" },
  "invite.many": { th: "หลายคน จนกว่าจะปิด", en: "For many, until you close it" },
} as const satisfies Record<string, Words>;
