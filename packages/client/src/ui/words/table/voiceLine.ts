import type { Words } from "../words";

/** What the page says about the sound: only what is true at this moment. */
export const VOICE_LINE = {
  "voiceLine.connecting": { th: "กำลังเชื่อมต่อบริการเสียง ผู้อื่นยังไม่ได้ยินคุณ", en: "Connecting to voice. Others cannot hear you yet." },
  "voiceLine.reconnecting": { th: "การส่งเสียงหยุดชั่วคราว กำลังเชื่อมต่อใหม่", en: "Voice disconnected. Others cannot hear you while reconnecting." },
  "voiceLine.noAnswer": { th: "บริการเสียงไม่ตอบสนอง ระบบกำลังเชื่อมต่อใหม่", en: "Voice service unavailable. Reconnecting…" },
  "voiceLine.blocked": { th: "เครือข่ายปิดกั้นบริการเสียง โปรดเปลี่ยนเครือข่ายหรือติดต่อฝ่ายไอที", en: "This network blocks voice. Switch networks or contact IT." },
  "voiceLine.micWaiting": { th: "ปิดไมโครโฟนชั่วคราวเนื่องจากขาดการเชื่อมต่อ ระบบจะเปิดอีกครั้งเมื่อผู้เข้าร่วมกลับมาครบ", en: "Microphone muted after disconnecting. It will reactivate when all participants return." },
  "voiceLine.micOff": { th: "ปิดไมโครโฟนเนื่องจากขาดการเชื่อมต่อ", en: "Your mic was turned off when the connection was lost" },
  "voiceLine.micAlone": { th: "ระบบปิดไมโครโฟนเมื่อไม่มีผู้ร่วมสนทนา และจะเปิดอีกครั้งเมื่อผู้เข้าร่วมเดิมกลับมา", en: "Microphone muted while alone. It will reactivate when the same participants return." },
  "voiceLine.leaveOff": { th: "ปิดไมโครโฟนต่อไป", en: "Keep muted" },
} as const satisfies Record<string, Words>;
