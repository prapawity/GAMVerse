import type { Words } from "../words";

/** What the presenter reads about the own shared screen: who sees it now, and what can be done. */
export const SHARE_LINE = {
  "shareLine.on": { th: "คุณกำลังแชร์ {what}", en: "You are sharing {what}" },
  "shareLine.starting": { th: "กำลังเริ่มแชร์ {what}", en: "Starting to share {what}" },
  "shareLine.newcomers": { th: "{names} เพิ่งมา ยังไม่เห็นจอของคุณ", en: "{names} just came and cannot see your screen yet" },
  "shareLine.pausedLine": { th: "หยุดแชร์จอชั่วคราว จะแชร์ต่อเมื่อเน็ตกลับมา", en: "Your screen is paused. It goes on when the connection is back" },
  "shareLine.pausedAlone": { th: "หยุดแชร์จอชั่วคราว ตอนนี้ไม่มีใครอยู่กับคุณ", en: "Your screen is paused. Nobody is with you now" },
  "shareLine.pausedOutside": { th: "หยุดแชร์จอชั่วคราว เพราะคุณยังไม่ได้ร่วมคุยที่นี่", en: "Your screen is paused, because you do not take part in the talk here" },
  "shareLine.asking": { th: "หยุดแชร์จอชั่วคราว ให้ {names} เห็นด้วยไหม", en: "Your screen is paused. Show it to {names} too?" },
  "shareLine.ended": { th: "เลิกแชร์จอแล้ว เพราะหยุดไปนานเกิน 2 นาที", en: "Your screen is no longer shared. It was paused for over 2 minutes" },
  "shareLine.titleOn": { th: "กำลังแชร์จอ", en: "Sharing your screen" },
  "shareLine.titlePaused": { th: "จอหยุดแชร์ชั่วคราว", en: "Screen paused" },
  "shareLine.stop": { th: "หยุดแชร์", en: "Stop sharing" },
  "shareLine.show": { th: "ให้เห็นจอ", en: "Show my screen" },
  "shareLine.again": { th: "แชร์อีกครั้ง", en: "Share again" },
  "shareLine.close": { th: "ปิดข้อความ", en: "Close" },
  "shareLine.wholeScreen": { th: "ทั้งหน้าจอ", en: "your whole screen" },
  "shareLine.window": { th: "หน้าต่างหนึ่ง", en: "one window" },
  "shareLine.tab": { th: "แท็บหนึ่งของเบราว์เซอร์", en: "one browser tab" },
  "shareLine.screen": { th: "จอ", en: "your screen" },
  "shareLine.andMore": { th: "{names} และอีก {count} คน", en: { one: "{names} and {count} more", other: "{names} and {count} more" } },
} as const satisfies Record<string, Words>;
