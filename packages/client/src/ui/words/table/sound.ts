import type { Words } from "../words";

/** What is wrong with my microphone, and what to do. */
export const SOUND = {
  "sound.interrupted": { th: "ตอนนี้เครื่องของคุณปิดไมค์ไว้ เช่น มีสายโทรเข้า ไม่มีใครได้ยินคุณ ไมค์จะกลับมาเอง", en: "Your computer has switched the mic off for now, for example for a call. Nobody hears you. The mic comes back by itself." },
  "sound.silent": { th: "เราไม่ได้ยินอะไรจากไมค์ของคุณ ดูสวิตช์ที่ไมค์ หรือเลือกไมค์อื่น", en: "We hear nothing from your mic. Check its switch, or choose another one." },
  "sound.blocked": { th: "เบราว์เซอร์ไม่ให้ใช้ไมค์แล้ว ไมค์จึงปิดอยู่ กดรูปข้างที่อยู่เว็บ อนุญาตไมค์ แล้วเปิดไมค์อีกครั้ง", en: "Your browser no longer allows the mic, so it is off. Press the sign beside the web address, allow the mic, then turn it on again." },
  "sound.gone": { th: "ไมค์ของคุณหยุดทำงาน ตอนนี้ปิดอยู่ ดูสายไมค์ หรือเลือกไมค์อื่น", en: "Your mic stopped working and is off. Check its cable, or choose another one." },
  "sound.found": { th: "เจอไมค์ใหม่: {name}", en: "New mic found: {name}" },
  "sound.foundOff": { th: "เจอไมค์: {name} ตอนนี้ไมค์ของคุณปิดอยู่", en: "Mic found: {name}. Your mic is off." },
  "sound.back": { th: "ไมค์ของคุณต่อกลับมาแล้ว", en: "Your own mic is connected again." },
  "sound.offInNewGroup": { th: "เริ่มคุยรอบใหม่ ไมค์ของคุณปิดอยู่", en: "A new conversation begins. Your mic is off." },
  "sound.turnOn": { th: "เปิดไมค์", en: "Turn on the mic" },
  "sound.turnOnWithThis": { th: "เปิดไมค์นี้", en: "Turn on this mic" },
  "sound.leaveOff": { th: "ปิดไว้ก่อน", en: "Leave it off" },
  "sound.useThis": { th: "ใช้ไมค์นี้", en: "Use this mic" },
  "sound.keepOther": { th: "ใช้ไมค์เดิม", en: "Keep the other one" },
  "sound.choose": { th: "เลือกไมค์", en: "Choose a mic" },
  "sound.unnamed": { th: "ไมค์อีกตัว", en: "another mic" },
} as const satisfies Record<string, Words>;
