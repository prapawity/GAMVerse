import type { Words } from "../words";

/** Availability labels and restroom journey feedback. */
export const STATUS = {
  "person.free": { th: "พร้อมสนทนา", en: "Available" },
  "person.busy": { th: "ไม่ว่าง", en: "Busy" },
  "person.meeting": { th: "อยู่ระหว่างประชุม", en: "In a meeting" },
  "person.lunch": { th: "พักเที่ยง", en: "At lunch" },
  "person.coffee": { th: "พักดื่มกาแฟ", en: "Coffee break" },
  "person.soon": { th: "พักชั่วคราว", en: "Temporarily away" },
  "person.away": { th: "ไม่อยู่หน้าจอ", en: "Away" },
  "person.off": { th: "ออฟไลน์", en: "Offline" },
  "me.freeOrBusy": { th: "สถานะของฉัน", en: "My status" },
  "me.free": { th: "พร้อมสนทนา", en: "Available" },
  "me.busy": { th: "ไม่ว่าง", en: "Busy" },
  "me.meeting": { th: "ประชุม", en: "Meeting" },
  "me.lunch": { th: "พักเที่ยง", en: "Lunch" },
  "me.break": { th: "พัก", en: "Break" },
  "me.soon": { th: "พักชั่วคราว", en: "Temporarily away" },
  "me.away": { th: "ไม่อยู่หน้าจอ", en: "Away" },
  "person.restroom": { th: "เข้าห้องน้ำ", en: "Restroom" },
  "me.restroom": { th: "เข้าห้องน้ำ", en: "Restroom" },
  "status.restroomUnavailable": { th: "ไม่พบห้องน้ำที่เข้าถึงได้", en: "No reachable restroom" },
  "status.restroomFailed": { th: "ไม่สามารถเริ่มเดินทางไปห้องน้ำได้", en: "Unable to start travel to the restroom" },
} as const satisfies Record<string, Words>;
