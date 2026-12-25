import type { Words } from "../words";

/** Rooms and bookings. */
export const ROOMS = {
  "rooms.title": { th: "จองห้อง", en: "Book a room" },
  "rooms.bookThis": { th: "จองห้องนี้", en: "Book this room" },
  "rooms.mine": { th: "ห้องที่ฉันจอง", en: "My bookings" },
  "rooms.today": { th: "วันนี้", en: "Today" },
  "rooms.tomorrow": { th: "พรุ่งนี้", en: "Tomorrow" },
  "rooms.anotherDay": { th: "วันอื่น", en: "Another day" },
  "rooms.start": { th: "เริ่ม", en: "Start" },
  "rooms.length": { th: "นาน", en: "Length" },
  "rooms.about": { th: "เรื่อง", en: "About" },
  "rooms.minutes": { th: "{count} นาที", en: { one: "{count} minute", other: "{count} minutes" } },
  "rooms.hours": { th: "{count} ชั่วโมง", en: { one: "{count} hour", other: "{count} hours" } },
  "rooms.seats": { th: "{count} ที่นั่ง", en: { one: "{count} seat", other: "{count} seats" } },
  "rooms.freeUntil": { th: "ว่างถึง {time}", en: "Free until {time}" },
  "rooms.takenUntil": { th: "ไม่ว่างถึง {time}", en: "Taken until {time}" },
  "rooms.free": { th: "ว่าง", en: "Free" },
  "rooms.taken": { th: "มีคนจอง", en: "Taken" },
  "rooms.yourTime": { th: "เวลาที่คุณเลือก", en: "Your time" },
  "rooms.fromTo": { th: "{from} ถึง {to}", en: "{from} to {to}" },
  "rooms.inMinutes": { th: "{name} อีก {count} นาที", en: { one: "{name} in {count} minute", other: "{name} in {count} minutes" } },
  "rooms.goThere": { th: "ไปห้องประชุม", en: "Go to the room" },
  "rooms.walkThere": { th: "เดินไปที่นี่", en: "Walk there" },
  "rooms.notes": { th: "สมุดจดของห้อง", en: "Notes of the room" },
  "rooms.giveBack": { th: "ยกเลิกการจอง", en: "Give the booking back" },
} as const satisfies Record<string, Words>;
