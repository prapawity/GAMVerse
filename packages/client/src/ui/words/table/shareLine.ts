import type { Words } from "../words";

/** What the presenter reads about the own shared screen: who sees it now, and what can be done. */
export const SHARE_LINE = {
  "shareLine.on": { th: "คุณกำลังแชร์ {what}", en: "You are sharing {what}" },
  "shareLine.starting": { th: "กำลังเริ่มแชร์ {what}", en: "Starting to share {what}" },
  "shareLine.newcomers": { th: "{names} เข้าร่วมใหม่และยังไม่เห็นหน้าจอของคุณ", en: "{names} joined and cannot see your screen yet." },
  "shareLine.pausedLine": { th: "พักการแชร์หน้าจอจนกว่าจะเชื่อมต่ออีกครั้ง", en: "Sharing paused until the connection resumes." },
  "shareLine.pausedAlone": { th: "พักการแชร์หน้าจอเนื่องจากไม่มีผู้ร่วมสนทนา", en: "Sharing paused. No other participants are present." },
  "shareLine.pausedOutside": { th: "พักการแชร์หน้าจอเนื่องจากคุณยังไม่ได้เข้าร่วมการสนทนา", en: "Sharing paused. Join the conversation to resume." },
  "shareLine.asking": { th: "พักการแชร์หน้าจอชั่วคราว ต้องการอนุญาตให้ {names} ดูหน้าจอหรือไม่", en: "Sharing paused. Allow {names} to view your screen?" },
  "shareLine.ended": { th: "สิ้นสุดการแชร์หน้าจอเนื่องจากหยุดชั่วคราวเกิน 2 นาที", en: "Screen sharing ended after more than 2 minutes on pause." },
  "shareLine.titleOn": { th: "กำลังแชร์หน้าจอ", en: "Sharing your screen" },
  "shareLine.titlePaused": { th: "พักการแชร์หน้าจอ", en: "Sharing paused" },
  "shareLine.stop": { th: "หยุดแชร์", en: "Stop sharing" },
  "shareLine.show": { th: "อนุญาตให้ดูหน้าจอ", en: "Show my screen" },
  "shareLine.again": { th: "แชร์อีกครั้ง", en: "Share again" },
  "shareLine.close": { th: "ปิดข้อความ", en: "Close" },
  "shareLine.wholeScreen": { th: "ทั้งหน้าจอ", en: "your whole screen" },
  "shareLine.window": { th: "หน้าต่าง", en: "one window" },
  "shareLine.tab": { th: "แท็บเบราว์เซอร์", en: "one browser tab" },
  "shareLine.screen": { th: "หน้าจอ", en: "your screen" },
  "shareLine.andMore": { th: "{names} และอีก {count} คน", en: { one: "{names} and {count} more", other: "{names} and {count} more" } },
} as const satisfies Record<string, Words>;
