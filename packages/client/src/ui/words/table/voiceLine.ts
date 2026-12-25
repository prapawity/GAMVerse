import type { Words } from "../words";

/** What the page says about the sound: only what is true at this moment. */
export const VOICE_LINE = {
  "voiceLine.connecting": { th: "กำลังต่อเสียง ยังไม่มีใครได้ยินคุณ", en: "Connecting your voice. Nobody hears you yet" },
  "voiceLine.reconnecting": { th: "ตอนนี้เสียงใช้ไม่ได้ ไม่มีใครได้ยินคุณ กำลังต่อให้ใหม่", en: "Voice is not working now. Nobody hears you. We are connecting it again" },
  "voiceLine.noAnswer": { th: "ระบบเสียงยังไม่ตอบ เราลองต่อให้เรื่อย ๆ", en: "The voice server does not answer. We keep trying" },
  "voiceLine.blocked": { th: "เครือข่ายนี้กันเสียงไว้ ลองใช้เน็ตอื่น เช่น เน็ตมือถือ หรือแจ้งฝ่ายไอที", en: "This network blocks voice. Try another one, such as your phone's, or tell your IT team" },
  "voiceLine.micWaiting": { th: "ไมค์ปิดอยู่เพราะเน็ตหลุด จะเปิดให้เองเมื่อทุกคนกลับมาครบ", en: "The connection was lost, so your mic is off. It comes back when everybody is here again" },
  "voiceLine.micOff": { th: "ไมค์ถูกปิดตอนเน็ตหลุด", en: "Your mic was turned off when the connection was lost" },
  "voiceLine.micAlone": { th: "ไม่มีใครอยู่กับคุณ ไมค์จึงปิดอยู่ จะเปิดให้เองเมื่อคนเดิมกลับมา", en: "Nobody is with you, so your mic is off. It comes back when the same people return" },
  "voiceLine.leaveOff": { th: "ปิดไว้อย่างเดิม", en: "Leave it off" },
} as const satisfies Record<string, Words>;
